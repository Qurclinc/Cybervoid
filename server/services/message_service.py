import uuid
import datetime as dt
from typing import List
from fastapi import BackgroundTasks
from sqlalchemy import exc
from sqlalchemy.ext.asyncio import AsyncSession

from core.enums import ChatType, Role, ChatMemberRole, MessagePrivacy, FriendshipStatus
from core.exceptions import (
    AppException, UserIsBlocked, MessageNotFound, NoPermission, InvalidAttachment,
    MessagePrivacyRestricted
)
from db.models import Message, User
from schemas import MessageCreate, MessageUpdate, MessageCreatePublic

from .chat_service import chat_service
from .media_service import media_service
from crud.crud_message import crud_messages
from crud.crud_block import crud_block
from crud.crud_chat_member import crud_chat_member
from crud.crud_attachment import crud_attachment
from crud.crud_user import crud_user
from crud.crud_friendship import crud_friendship

#TODO: Самый большой претендент на вынос в отдельный микросервис на Go с использованием очередей. 
class MessageService():
    """Сервисный слой работы с сообщениями"""
    
    async def create_message(
        self,
        requester: User,
        message_data: MessageCreatePublic,
        session: AsyncSession
    ) -> Message:
        """Вызывается в результате отправки сообщения

        Аргументы:
            requester (User): Отправитель сообщения
            message_data (MessageCreatePublic): ID чата и данные сообщения
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            ChatNotFoundError: Чата не существует
            UserNotInChat: Пользователь не принадлежит к чату
            UserIsBlocked: Отправитель заблокирован получателем (в контексте личных сообщений)
            MessagePrivacyRestricted: Получатель ограничил входящие сообщения настройками приватности
            InvalidAttachment: Чужое, несуществующее или уже прикреплённое вложение
            AppException: Внутренняя ошибка приложения
            

        Возвращает:
            Message: Отправленное сообщение
        """
        
        message_create_data = message_data.model_dump(exclude={"attachments"})
        
        # Формирование объекта на добавление
        message_create = MessageCreate(
            **message_create_data,
            sender_id=requester.id
        )
        
        # Клиенту доверять нельзя: файл должен быть загружен самим отправителем и ещё нигде не прикреплён
        attachments = await media_service.verify_attachments(message_data.attachments, requester.id)
        if await crud_attachment.read_taken_keys([att.storage_key for att in attachments], session):
            raise InvalidAttachment()
        
        # Оптимизированный SQL-запрос отправки сообщения
        try:
            message = await crud_messages.create_optimized(
                message_create,
                session,
                attachments
            )
        except exc.IntegrityError:
            # Тот же файл одновременно прикрепили к другому сообщению (uq_attachments_storage_key)
            await session.rollback()
            raise InvalidAttachment()
        
        if message:
            return message 
        
        # Если запрос ничего не вернул (то есть некорректный) то нужно выяснить почему:
        chat, _ = await chat_service.get_chat(requester, message_data.chat_id, session)
        if chat.type == ChatType.PRIVATE:
            other_members = [
                member
                for member in await crud_chat_member.read_chat_members(chat.id, session)
                if member.user_id != requester.id
            ]
            # Собеседника может не быть, если его аккаунт удалён
            if other_members:
                other_id = other_members[0].user_id
                if await crud_block.read(other_id, requester.id, session):
                    raise UserIsBlocked()
                other_user = await crud_user.read(other_id, session)
                if other_user:
                    if other_user.privacy_messages == MessagePrivacy.NOBODY:
                        raise MessagePrivacyRestricted()
                    if other_user.privacy_messages == MessagePrivacy.FRIENDS:
                        rel = await crud_friendship.get_relationship(requester.id, other_id, session)
                        if not (rel and rel.status == FriendshipStatus.ACCEPTED):
                            raise MessagePrivacyRestricted()
            
        raise AppException()
        
    async def get_messages(
        self,
        requester: User,
        chat_id: uuid.UUID,
        session: AsyncSession,
        limit: int = 50,
        cursor_created_at: dt.datetime | None = None,
        cursor_id: uuid.UUID | None = None
    ) -> List[Message]:
        """Получение списка сообщений из чата с поддержкой курсорной пагинации.
        Важно осуществить её на frontend-части, иначе всё бессмысленно и работать не будет

        Аргументы:
            requester (User): Отправитель запроса
            chat_id (uuid.UUID): ID чата
            session (AsyncSession): Сессия для работы с БД
            limit (int, optional): Количество получаемых за запрос сообщений. По умолчанию 50.
            cursor_created_at (dt.datetime | None, optional): Время создания последнего загруженного сообщения (для смещения выборки в прошлое). По умолчанию None.
            cursor_id (uuid.UUID | None, optional): ID последнего загруженного сообщения (для разрешения коллизий, если несколько сообщений отправлены в одну миллисекунду). По умолчанию None.

        Возвращает:
            List[Message]: Список сообщений
        """
        await chat_service.get_chat(requester, chat_id, session)
        
        return await crud_messages.read_chat_history(
            chat_id=chat_id,
            session=session,
            limit=limit,
            cursor_created_at=cursor_created_at,
            cursor_id=cursor_id
        )
        
        
    async def update_message(
        self,
        requester: User,
        message_id: uuid.UUID,
        message_created_at: dt.datetime,
        message_data: MessageUpdate,
        session: AsyncSession
    ) -> Message:
        """Обновление содержимого отправленного сообщения

        Аргументы:
            requester (User): Отправитель запроса
            message_id (uuid.UUID): ID сообщени
            message_created_at (dt.datetime): Время отправки сообщения
            message_data (MessageUpdate): Содержимое, которое нужно обновить
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            MessageNotFound: Сообщение не найдено
            NoPermission: Нет прав на операцию
            UserNotInChat: Пользователь уже не состоит в чате

        Returns:
            Message: Изменённое сообщение
        """
        # Можно не проверять существующий чат, ибо если сообщение есть, значит чат точно существует
        message = await crud_messages.read(message_id, message_created_at, session)
        
        if not(message):
            raise MessageNotFound()
        
        # Редактировать можно только своё сообщение
        if requester.id != message.sender_id:
            raise NoPermission()
        
        # Покинувший чат не может править в нём сообщения
        await chat_service.get_chat(requester, message.chat_id, session)
        
        # Применение изменений. refresh в CRUD сбрасывает вложения, их нужно подгрузить заново
        message = await crud_messages.update(message, message_data, session)
        await session.refresh(message, ["attachments"])
        return message
    
    #TODO: Подумать о soft-delete (помечать как удалённое а не удалять)
    async def delete_message(
        self,
        requester: User,
        message_id: uuid.UUID,
        message_created_at: dt.datetime,
        background_tasks: BackgroundTasks,
        session: AsyncSession
    ) -> bool:
        """Удаление сообщения. Также занимается удалением вложений.

        Аргументы:
            requester (User): Отправитель запроса
            message_id (uuid.UUID): ID сообщения
            message_created_at (dt.datetime): Время отправки
            background_tasks (BackgroundTasks): Фоновая задача для удаления
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            MessageNotFound: Сообщения не существует
            NoPermission: Нет прав на операцию
            
        Возвращает:
            bool: Успех операции
        """
        
        # Существование сообщения - гарант что существует чат
        message = await crud_messages.read(message_id, message_created_at, session)
        
        if not(message):
            raise MessageNotFound()
        
        # Необходимо проверить права
        _, member = await chat_service.get_chat(requester, message.chat_id, session)
        
        # Ключи нужно сохранить до удаления
        storage_keys_to_delete = [att.storage_key for att in message.attachments]
        
        # Удалять можно только своё сообщение или чужое при наличии прав
        if (requester.id != message.sender_id) and \
            (requester.role < Role.ADMIN and member.role < ChatMemberRole.ADMIN):
            raise NoPermission()
        
        result = await crud_messages.delete(message, session)
        if result and storage_keys_to_delete:
            for key in storage_keys_to_delete:
                background_tasks.add_task(media_service.delete_media, key)
                
        return result

message_service = MessageService()