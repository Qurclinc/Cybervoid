import random
from typing import List, Tuple
import uuid
from fastapi import BackgroundTasks
from sqlalchemy import exc
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import Chat, ChatMember, User
from schemas import (
    ChatCreate, ChatUpdate, ChatCreatePublic,
    ChatMemberCreate, ChatMemberRemove, ChatMemberPublic, ChatMemberUpdate
)
from crud import crud_chat, crud_chat_member, crud_user, crud_attachment, crud_block, crud_friendship
from .media_service import media_service
from core.enums import ChatType, ChatMemberRole, MessagePrivacy, FriendshipStatus
from core.exceptions import (
    NoPermission, UserNotFound, UserNotInChat, UserAlreadyInChat, 
    ChatAlreadyExists, ChatException, ChatNotFoundError, PrivateChatError,
    UserIsBlocked, MessagePrivacyRestricted
)

class ChatService:
    """Класс сервисного слоя для управления чатами и их составом"""
    
    async def _remove_chat(
        self,
        chat: Chat,
        session: AsyncSession,
        background_tasks: BackgroundTasks | None = None
    ) -> bool:
        """Удаляет чат без проверки прав. Сообщения, вложения и участники удаляются каскадом в БД,
        файлы вложений — фоновой задачей из хранилища

        Аргументы:
            chat (Chat): Удаляемый чат
            session (AsyncSession): Сессия для работы с БД
            background_tasks (BackgroundTasks | None, optional): Фоновые задачи для удаления файлов. По умолчанию None

        Возвращает:
            bool: Успех операции
        """
        storage_keys = await crud_attachment.read_chat_keys(chat.id, session)
        result = await crud_chat.delete(chat, session)
        if result and background_tasks:
            for key in storage_keys:
                background_tasks.add_task(media_service.delete_media, key)
        return result
    
    async def create_chat(
        self,
        requester: User,
        chat_create: ChatCreatePublic,
        session: AsyncSession
    ) -> Chat:
        """Осуществляет создания чата в системе и добавляет необходимых пользователей

        Аргументы:
            requester (User): Отправителя запроса
            chat_create (ChatCreatePublic): Объект с параметрами чата
            others (List[User]): Список с объектами пользователей, которых необходимо добавить в чат
            session (AsyncSession): Сессия для работы с БД
            
        Исключения:
            ChatAlreadyExists: Чат уже существует
            ChatException: Нельзя создать пустой чат с самим собой
            UserIsBlocked: Собеседник добавил отправителя в чёрный список
            MessagePrivacyRestricted: Собеседник ограничил круг лиц, которые могут ему писать
            
        Возвращает:
            Chat: Созданный чат
        """
        # Личные чаты не имеют отдельного названия. В списке будут динамически получать 
        # имя собеседника, с кем личный чат на фроентенде(?)
        
        # Без самого инициатора и без повторов (порядок сохраняется)
        valid_users = list(dict.fromkeys(u_id for u_id in chat_create.users if u_id != requester.id))
        
        if not valid_users:
            raise ChatException() # Нельзя создать чат без собеседников
        
        if chat_create.type == ChatType.PRIVATE:
            chat_create.title = None
            others = valid_users[:1]
            
            # Проверка что второй пользователь для личного чата вообще существует
            other_user = await crud_user.read(others[0], session)
            if not other_user:
                raise UserNotFound()
            if (await crud_chat.get_private_chat(requester.id, others[0], session)):
                raise ChatAlreadyExists()
            
            # Проверка чёрного списка и модификатора доступа на входящие сообщения
            if await crud_block.read(other_user.id, requester.id, session):
                raise UserIsBlocked()
            if other_user.privacy_messages == MessagePrivacy.NOBODY:
                raise MessagePrivacyRestricted()
            if other_user.privacy_messages == MessagePrivacy.FRIENDS:
                rel = await crud_friendship.get_relationship(requester.id, other_user.id, session)
                if not (rel and rel.status == FriendshipStatus.ACCEPTED):
                    raise MessagePrivacyRestricted()
        else:
            # Несуществующих пользователей просто пропускаем
            existing = set(await crud_user.read_existing_ids(valid_users, session))
            others = [u_id for u_id in valid_users if u_id in existing]

        chat_create_schema = ChatCreate(
            **chat_create.model_dump(exclude={"users"}),
            created_by=requester.id
        )
        
        # Для личных сообщений - оба равноправны, оба с максимальными привилегиями
        others_role = ChatMemberRole.OWNER if chat_create.type == ChatType.PRIVATE else ChatMemberRole.USER
        members = {other_id: others_role for other_id in others}
        # Важно добавить самого инициатора создания чата
        members[requester.id] = ChatMemberRole.OWNER
        
        return await crud_chat.create_with_members(chat_create_schema, members, session)
    
    async def get_chat(
        self,
        requester: User,
        chat_id: uuid.UUID,
        session: AsyncSession
    ) -> Tuple[Chat, ChatMember]:
        """Получает объект чата по его идентификатору для дальнейших работ

        Аргументы:
            requester (User): Отправитель запроса
            chat_id (uuid.UUID): ID чата
            session (AsyncSession): Сессия для работы с БД
            
        Исключение:
            ChatNotFoundError: Чата не существует в базе данных
            UserNotInChat: Запрашивающий пользователь не состоит в данном чате

        Возвращает:
            Tuple[Chat, ChatMember]: Кортеж с чатом и запросившим участником
        """
        
        chat = await crud_chat.read(chat_id, session)
        if not(chat):
            raise ChatNotFoundError()
        
        # Чат можно просматривать только если ты его участник
        user = await crud_chat_member.read(requester.id, chat_id, session)
        if not(user):
            raise UserNotInChat()
        return chat, user
        
        
    async def get_user_chats(
        self,
        requester: User,
        session: AsyncSession
    ) -> List[Chat]:
        """Получает список чатов пользователя

        Аргументы:
            requester (User): Отправитель запроса
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Chat]: Список чатов, в которых состоит пользователь
        """
        chats_list = await crud_chat.read_users_chat(requester.id, session)
        return chats_list
        
    
    async def add_member(
        self,
        requester: User,
        chat_member_create: ChatMemberCreate,
        session: AsyncSession
    ):
        """Добавляет нового участника в чат

        Аргументы:
            requester (User): Отправитель запроса
            chat_member_create (ChatMemberCreate): Pydantic-схема содержащая ID пользователя которого нужно добавить и ID чата, куда добавить
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            UserAlreadyInChat: Пользователь уже находится в чате
            PrivateChatError: В приватный чат нельзя добавлять других пользователей
            NoPermission: Отсутствие прав на операцию
            UserNotFound: Приглашаемого пользователя не существует
            UserNotInChat: Приглашающий пользователь не находится в чате (из другого метода)
            ChatNotFoundError: Чата не существует (из другого метода)

        Возвращает:
            ChatMemberPublic: Объект добавленного участника чата
        """
        
        # Сначала права приглашающего, чтобы посторонний не мог выяснять состав чужих чатов
        chat, user = await self.get_chat(requester, chat_member_create.chat_id, session)
        # В приватные чаты нельзя никого добавлять
        if chat.type == ChatType.PRIVATE:
            raise PrivateChatError()
        
        if user.role < ChatMemberRole.ADMIN:
            raise NoPermission()
        
        # Нужна проверка, что добавляется вообще существующий пользователь
        if not(await crud_user.read(chat_member_create.user_id, session)):
            raise UserNotFound()
        
        if await crud_chat_member.read(chat_member_create.user_id, chat_member_create.chat_id, session):
            raise UserAlreadyInChat()
        
        try:
            result = await crud_chat_member.create(chat_member_create, session)
        except exc.IntegrityError: # Параллельное добавление того же пользователя
            raise UserAlreadyInChat()
        return ChatMemberPublic.model_validate(result)
    
    async def remove_member(
        self,
        requester: User,
        chat_member_remove: ChatMemberRemove,
        session: AsyncSession
    ):
        """Исключает участника из чата

        Аргументы:
            requester (User): Отправитель запроса
            chat_member_remove (ChatMemberRemove): Объект, содержащий ID пользователя и чата
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            ChatException: Попытка исключить самого себя
            ChatNotFoundError: Чата не существует
            PrivateChatError: Нельзя никого исключать из приватного чата
            NoPermission: Отсутствие прав на операцию
            UserNotInChat: Пользователя нет в данном чате (или удаляющего, или удаляемого)
        """
        if requester.id == chat_member_remove.user_id:
            raise ChatException() # Общее исключение, но нахожу его допустимым
        
        chat, user = await self.get_chat(requester, chat_member_remove.chat_id, session)
        if chat.type == ChatType.PRIVATE:
            raise PrivateChatError()
        
        # Тот, кто удаляет
        if user.role < ChatMemberRole.ADMIN:
            raise NoPermission()
        
        chat_member = await crud_chat_member.read(chat_member_remove.user_id, chat_member_remove.chat_id, session)
        if not(chat_member):
            raise UserNotInChat()
        
        # Чтобы пользователь не мог удалить другого админа или создателя чата
        if user.role <= chat_member.role:
            raise NoPermission()
        
        
        result = await crud_chat_member.delete(chat_member, session)
        return result
    
    async def leave_chat(
        self,
        requester: User,
        chat_id: uuid.UUID,
        session: AsyncSession,
        background_tasks: BackgroundTasks | None = None
    ) -> bool:
        """Участник сам покидает чат. Если последний владелец покидает чат и в нём ещё остались участники,
        то роль владельца переходит к случайному администратору (или участнику, если админов нет).
        Если чат остаётся пустым, то он удалится

        Аргументы:
            requester (User): Отправитель запроса
            chat_id (uuid.UUID): ID чата, который необходимо покинуть
            session (AsyncSession): Сессия для работы с БД
            background_tasks (BackgroundTasks | None, optional): Фоновые задачи для удаления файлов. По умолчанию None

        Исключения:
            PrivateChatError: Покинуть приватный чат нельзя (только удалить)
            UserNotInChat: Пользователь не состоит в чате
            ChatNotFoundError: Чата не существует

        Возвращает:
            bool: Успех операции
        """
        chat, chat_member = await self.get_chat(requester, chat_id, session)
        
        if chat.type == ChatType.PRIVATE:
            raise PrivateChatError()
        
        
        members = await crud_chat_member.read_chat_members(chat_id, session)
        others = [m for m in members if m.user_id != requester.id]
        
        # Если пользователь был последним в чате, то удалить чат при выходе.
        # Права не проверяются: последний участник мог и не быть владельцем
        if not others:
            return await self._remove_chat(chat, session, background_tasks) # т.к. удаление каскадное, запись сама удалится
        
        # Если ещё кто-то остался в чате, а владельцев среди них нет - передать владение
        if chat_member.role == ChatMemberRole.OWNER and \
            not any(m.role == ChatMemberRole.OWNER for m in others):
            admins = [m for m in others if m.role == ChatMemberRole.ADMIN]
            new_owner = random.choice(admins or others)
            await crud_chat_member.update(new_owner, ChatMemberUpdate(role=ChatMemberRole.OWNER), session)
        
        return await crud_chat_member.delete(chat_member, session)
    
    
    async def update_chat(
        self,
        requester: User,
        chat_id: uuid.UUID,
        chat_update: ChatUpdate,
        session: AsyncSession
    ) -> Chat:
        """Обновление информации о чате

        Аргументы:
            requester (User): Отправитель запроса
            chat_id (uuid.UUID): ID чата, который будет изменён
            chat_update (ChatUpdate): Данные об изменениях
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            ChatNotFoundError: Чата не существует
            UserNotInChat: Пользователь не состоит в чате
            PrivateChatError: Невозможно изменить подпись личного чата
            NoPermission: Отсутствие прав на операцию

        Возвращает:
            Chat: Изменённый чат
        """
        chat,chat_member = await self.get_chat(requester, chat_id, session)
        if chat.type == ChatType.PRIVATE:
            raise PrivateChatError()
        
        if chat_member.role < ChatMemberRole.ADMIN:
            raise NoPermission()
        
        return await crud_chat.update(chat, chat_update, session)
    
    async def delete_chat(
        self,
        requester: User,
        chat_id: uuid.UUID,
        session: AsyncSession,
        background_tasks: BackgroundTasks | None = None
    ) -> bool:
        """Удаляет чат из системы. Все участники чата и сообщения должны удалиться каскадом
        (зафиксировано на уровне БД)

        Аргументы:
            requester (User): Отправитель запроса
            chat_id (uuid.UUID): ID чата
            session (AsyncSession): Сессия для работы с БД
            background_tasks (BackgroundTasks | None, optional): Фоновые задачи для удаления файлов. По умолчанию None

        Исключения:
            NoPermission: Недостаточно прав для операции
            ChatNotFoundError: Чат не существует (из другого метода)
            UserNotInChat: Пользователя нет в чате

        Возвращает:
            bool: Успех операции
        """
        chat, chat_member = await self.get_chat(requester, chat_id, session)

        if chat_member.role < ChatMemberRole.OWNER:
            raise NoPermission()
        
        return await self._remove_chat(chat, session, background_tasks)
    
    async def get_members(
        self,
        requester: User,
        chat_id: uuid.UUID,
        session: AsyncSession
    ) -> List[ChatMember]:
        """Получает список всех участников чата

        Аргументы:
            requester (User): Отправитель запроса
            chat_id (uuid.UUID): ID чата
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            UserNotInChat: Пользователя нет в чате
            ChatNotFoundError: Чата не существует

        Возвращает:
            List[ChatMember]: Список участников чата
        """
        await self.get_chat(requester, chat_id, session)
        
        return await crud_chat_member.read_chat_members(chat_id, session)
    
    async def change_member_role(
        self,
        requester: User,
        user_id: uuid.UUID,
        chat_id: uuid.UUID,
        role_update: ChatMemberUpdate,
        session: AsyncSession
    ) -> ChatMember:
        """Изменение роли пользователя в чате

        Аргументы:
            requester (User): Отправитель запроса
            user_id (uuid.UUID): ID редактируемого участника
            chat_id (uuid.UUID): ID чата
            role_update (ChatMemberUpdate): Роль, которую нужно присвоить участнику
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PrivateChatError: Невозможно изменить роли в личных чатах
            NoPermission: Отсутствие прав на выполнение операции
            UserNotInChat: Изменяющий или изменяемый пользователь не состоит в чате
            ChatNotFound: Чата не существует (из другого метода)

        Возвращает:
            ChatMember: Изменённый участник чата
        """
        
        chat, user = await self.get_chat(requester, chat_id, session)
        if chat.type == ChatType.PRIVATE:
            raise PrivateChatError()
        
        member = await crud_chat_member.read(user_id, chat_id, session)
        if not(member):
            raise UserNotInChat()
        
        # Защита от произвольного изменения роли, а также возможности понизить равного или старше
        if user.role < ChatMemberRole.ADMIN or member.role >= user.role or role_update.role >= user.role:
            raise NoPermission()
        
        return await crud_chat_member.update(member, role_update, session)
    
    
chat_service = ChatService()