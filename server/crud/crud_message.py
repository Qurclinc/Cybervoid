from typing import List
import datetime as dt
import uuid
from uuid6 import uuid7

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import types, select, insert, and_, or_, literal, exists
from sqlalchemy.orm import selectinload
from sqlalchemy.orm.attributes import set_committed_value

from .crud import CRUD
from core.enums import ChatType, MessagePrivacy, FriendshipStatus
from db.models import Message, ChatMember, Block, Chat, Attachment, User, Friendship
from schemas import MessageCreate, AttachmentCreate

class CrudMessages(CRUD[Message]):
    """Класс для операций с сообщениями"""
    
    def __init__(self):
        super().__init__(Message)
    
    async def create_optimized(
        self,
        message_create: MessageCreate,
        session: AsyncSession,
        attachments_data: List[AttachmentCreate] | None = None,
    ) -> Message | None:
        """Оптимизированный запрос создания сообщения

        Аргументы:
            message_create (MessageCreate): Pydantic-схема, на основе которой создаётся сообщение для записи в БД
            session (AsyncSession): Сессия для работы с БД
            attachments_data (List[AttachmentCreate], optional): Список вложений, принадлежащих к сообщению. По умолчанию None

        Возвращает:
            Message | None: Отправленное сообщение или None (в случае несоблюдения условий)
        """
        
        # ID записи не создастся само таким образом
        message_id = uuid7()
        
        # Проверка что отправитель состоит в чате
        is_member_query = (
            select(1)
            .where(
                ChatMember.chat_id == message_create.chat_id,
                ChatMember.user_id == message_create.sender_id
            )
        )
        
        # Проверка что в личном чате пользователь не заблокирован
        is_blocked_query = (
            select(1)
            .select_from(Chat)
            .join(ChatMember, ChatMember.chat_id == Chat.id)
            .join(Block, and_(
                Block.blocked_user_id == message_create.sender_id,
                Block.user_id == ChatMember.user_id
            ))
            .where(
                Chat.id == message_create.chat_id,
                Chat.type == ChatType.PRIVATE,
                ChatMember.user_id != message_create.sender_id
            )
        )
        
        # Проверка модификатора доступа privacy_messages у собеседника в личном чате
        is_friend_query = (
            select(1)
            .where(
                Friendship.status == FriendshipStatus.ACCEPTED,
                or_(
                    and_(
                        Friendship.requester_id == message_create.sender_id,
                        Friendship.addressee_id == User.id
                    ),
                    and_(
                        Friendship.requester_id == User.id,
                        Friendship.addressee_id == message_create.sender_id
                    )
                )
            )
        )
        
        is_privacy_restricted_query = (
            select(1)
            .select_from(Chat)
            .join(ChatMember, ChatMember.chat_id == Chat.id)
            .join(User, User.id == ChatMember.user_id)
            .where(
                Chat.id == message_create.chat_id,
                Chat.type == ChatType.PRIVATE,
                ChatMember.user_id != message_create.sender_id,
                or_(
                    User.privacy_messages == MessagePrivacy.NOBODY,
                    and_(
                        User.privacy_messages == MessagePrivacy.FRIENDS,
                        ~exists(is_friend_query)
                    )
                )
            )
        )
        
        # Сбор для select_from
        select_stmt = (
            select(
                literal(message_id, type_=types.UUID).label("id"),
                literal(message_create.chat_id, type_=types.UUID).label("chat_id"),
                literal(message_create.sender_id, type_=types.UUID).label("sender_id"),
                literal(message_create.payload, type_=types.TEXT).label("payload"),
            )
            .where(
                exists(is_member_query),
                ~exists(is_blocked_query),
                ~exists(is_privacy_restricted_query)
            )
        )
        
        # Итоговый запрос
        query = (
            insert(Message)
            .from_select(
                ["id", "chat_id", "sender_id", "payload"], select_stmt
            )
            .returning(Message)
        )
        
        result = await session.execute(query)
        message = result.scalar_one_or_none()
        
        if message:
            attachments_insert = []
            if attachments_data:
                for att in attachments_data:
                    attachments_insert.append({
                        "message_id": message.id,
                        "message_created_at": message.created_at,
                        "uploader_id": message.sender_id,
                        "storage_key": att.storage_key,
                        "original_name": att.original_name,
                        "mime_type": att.mime_type,
                        "size_bytes": att.size_bytes
                    })
                    
                # Сделать массовую вставку эффективнее
                await session.execute(insert(Attachment).values(attachments_insert))
            await session.commit()
        
            if attachments_data:
                await session.refresh(message, ["attachments"])
            else:
                # Без вложений нет смысла в лишнем запросе, но коллекция должна быть загружена (lazy="raise")
                set_committed_value(message, "attachments", [])
        
        return message
    
    async def read_chat_history(
        self,
        chat_id: uuid.UUID,
        session: AsyncSession,
        limit: int = 50,
        cursor_created_at: dt.datetime | None = None,
        cursor_id: uuid.UUID | None = None
    ) -> List[Message]:
        """Операция чтения истории чата

        Аргументы:
            chat_id (uuid.UUID): ID чата, чьи сообщения нужно получить
            session (AsyncSession): Сессия для работы с БД
            limit (int, optional): Порция сообщений, которую можно получить за раз. По умолчанию 50
            cursor_created_at (dt.datetime | None, optional): Курсор по первичному ключу "время создания". По умолчанию None
            cursor_id (uuid.UUID | None, optional): Курсор по первичному ключу "ID сообщения". По умолчанию None

        Возвращает:
            List[Message] | None: Список сообщений чата или None
        """
        query = select(Message).where(
            Message.chat_id == chat_id
        )
        
        if cursor_created_at is not None and cursor_id is not None:
            query = query.where(
                (Message.created_at < cursor_created_at)
                | (
                    (Message.created_at == cursor_created_at)
                    & (Message.id < cursor_id)
                )
            )
        
        query = (
            query
            .options(selectinload(Message.attachments))
            .order_by(
                Message.created_at.desc(),
                Message.id.desc()
            )
            .limit(limit)
        )
        
        result = await session.execute(query)
        return list(result.scalars().all())
    
    async def read(
        self,
        message_id: uuid.UUID,
        message_created_at: dt.datetime,
        session: AsyncSession
    ) -> Message | None:
        """Операция получения сообщения из базы данных по композитному ключу

        Аргументы:
            message_id (uuid.UUID): ID сообщения
            message_created_at (dt.datetime): Время его написания
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            Message | None: Объект сообщения или None в случае отсутствия
        """
        
        query = select(Message).where(
            Message.id == message_id,
            Message.created_at == message_created_at
        ).options(selectinload(Message.attachments))
        result = await session.execute(query)
        message = result.scalar_one_or_none()
        
        return message
    
crud_messages = CrudMessages()