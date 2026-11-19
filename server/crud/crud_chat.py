from typing import Dict, List
import uuid
from sqlalchemy import select, exc
from sqlalchemy.ext.asyncio import AsyncSession
from .crud import CRUD
from db.models import ChatMember, Chat
from core.enums import ChatType, ChatMemberRole
from schemas import ChatCreate

class CrudChat(CRUD[Chat]):
    """Класс для атомарных операций с чатами"""
    def __init__(self):
        super().__init__(Chat)
        
    async def get_private_chat(
        self,
        user1: uuid.UUID,
        user2: uuid.UUID,
        session: AsyncSession
    ) -> Chat | None:
        """Ищет существующий личный чат между двумя пользователями

        Аргументы:
            user1 (uuid.UUID): ID первого пользователя
            user2 (uuid.UUID): ID второго пользователя
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            Chat | None: Объект чата или None
        """
        
        query = (
            select(Chat)
            .where(
                Chat.type == ChatType.PRIVATE,
                Chat.id.in_(select(ChatMember.chat_id).where(ChatMember.user_id == user1)),
                Chat.id.in_(select(ChatMember.chat_id).where(ChatMember.user_id == user2))
            )
        )
        # limit на случай, если гонка запросов всё же породила дубликат личного чата
        result = await session.execute(query.limit(1))
        return result.scalars().first()
    
    async def create_with_members(
        self,
        chat_create: ChatCreate,
        members: Dict[uuid.UUID, ChatMemberRole],
        session: AsyncSession
    ) -> Chat:
        """Создаёт чат вместе с участниками одной транзакцией, чтобы не оставалось полупустых чатов

        Аргументы:
            chat_create (ChatCreate): Данные чата
            members (Dict[uuid.UUID, ChatMemberRole]): Участники: ID пользователя -> роль
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            exc.IntegrityError: Поднимает ошибку целостности данных на уровень выше

        Возвращает:
            Chat: Созданный чат
        """
        chat = Chat(**chat_create.model_dump())
        try:
            session.add(chat)
            await session.flush()
            session.add_all([
                ChatMember(chat_id=chat.id, user_id=user_id, role=role)
                for user_id, role in members.items()
            ])
            await session.commit()
            await session.refresh(chat)
        except exc.IntegrityError:
            await session.rollback()
            raise
        return chat
        
    async def read_users_chat(
        self,
        user_id: uuid.UUID,
        session: AsyncSession
    ) -> List[Chat]:
        """Получение списка всех чатов пользователя

        Аргументы:
            user_id (uuid.UUID): ID пользователя, чьи чаты нужно получить
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Chat]: Список чатов
        """
        query = select(Chat).where(Chat.id.in_(        
            select(ChatMember.chat_id).where(ChatMember.user_id==user_id)
        ))
        result = await session.execute(query)
        chats_list = result.scalars().all()
        return list(chats_list)
    
crud_chat = CrudChat()