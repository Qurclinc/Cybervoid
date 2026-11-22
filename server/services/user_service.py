import uuid
from typing import List

from fastapi import UploadFile, BackgroundTasks
from sqlalchemy import exc
from sqlalchemy.ext.asyncio import AsyncSession

from crud import crud_user, crud_block, crud_friendship, crud_chat, crud_chat_member
from db.models import User, Block, Friendship
from schemas import (
    UserPublic, UserPublicShort, UserRegister, UserCreate, UserUpdate, UserChangeRole,
    UserAccountStatus, 
    BlockCreate, BlockPublic,
    FriendshipCreate, FriendshipUpdate, FriendRequestsPublic
)
from core.exceptions import (
    AppException, NoPermission,
    UserNotFound, PasswordsDontMatch, UsernameTaken, EmailTaken, OwnerViolation,
    SelfBlock, UserAlreadyBlocked, UserNotBlocked, UserIsBlocked,
    FriendshipRequestSent, SelfFriendshipRequest, InvalidFriendshipRequest
)
from core.enums import Role, FriendshipStatus, ChatType, MessagePrivacy, StatusPrivacy
from security.security import get_password_hash, verify_password_hash
from websocket.manager import ws_manager
from .media_service import media_service
from .chat_service import chat_service

class UserService:
    """Класс сервисного слоя для управления пользователем и межпользовательского взаимодействия"""
    
    ### Внутренние операции, помогающие избавиться от дублирования кода
    async def _perform_accept_friend_request(
        self,
        friendship: Friendship,
        session: AsyncSession
    ) -> Friendship:
        """Вспомогательная функция обновляющая запись о состоянии дружбы между пользователями,
        избавляющая от повторных запросов и некоторого дублирования кода.

        Аргументы:
            friendship (Friendship): Запись о заявке дружбы
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            InvalidFriendshipRequest: Некорректный запрос

        Возвращает:
            Friendship: Обновлённая запись
        """
        friendship_update = FriendshipUpdate(status=FriendshipStatus.ACCEPTED)
        try:
            result = await crud_friendship.update(friendship, friendship_update, session)
        except exc.IntegrityError:
            raise InvalidFriendshipRequest()
        return result
    
    ### Базовые операции CRUD
    async def register(
        self,
        user_data: UserRegister,
        session: AsyncSession
    ) -> UserPublic:
        """Регистрирует пользователя в системе

        Аргументы:
            user_data (UserRegister): Данные для регистрации, получаемые API. Контролируются пользователем
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PasswordsDontMatch: Пароли не совпадают
            EmailTaken: Email занят
            UsernameTaken: Имя пользователя занято
            AppException: Общее исключение приложения

        Возвращает:
            UserPublic:  Зарегистрированный пользователь 
        """
        if user_data.password != user_data.password2:
            raise PasswordsDontMatch()
        # Пароль в хешированном виде для сохранения
        hashed_password = await get_password_hash(user_data.password)
        
        # Объект для CRUD'а
        user_create = UserCreate(
            email=user_data.email,
            username=user_data.username,
            password_hash=hashed_password,
            display_name=user_data.display_name
        )
        
        try:
            user = await crud_user.create(user_create, session)
        except exc.IntegrityError as ex:

            if "uq_users_email" in str(ex.orig):
                raise EmailTaken()
            elif "uq_users_username" in str(ex.orig):
                raise UsernameTaken()
            else:
                print(f"Database Integrity Error: {str(ex.orig)}") 
                raise AppException()
        public = UserPublic.model_validate(user)
        public.is_online = ws_manager.is_online(user.id)
        return public
    
    async def get_user(
        self,
        requester: User,
        target_id: uuid.UUID,
        session: AsyncSession
    ) -> UserPublic | UserPublicShort:
        """Осуществляет запрос к базе данных за получением информации о пользователе и возвращает
        ту информацию, которую запрашивающий может получить с учётом блокировок и приватности

        Аргументы:
            requester (User): Тот, кто делает запрос на получение данных пользователя
            target_id (uuid.UUID): ID пользователя, чьи данные необходимо получить
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            UserNotFound: Пользователь с target_id не найден в системе

        Возвращает:
            UserPublic | UserPublicShort: Информация о пользователе
        """
        user = await crud_user.read(target_id, session)
        if not(user):
            raise UserNotFound()
        
        is_self = requester.id == user.id
        if not is_self:
            is_blocked = await crud_block.read(target_id, requester.id, session)
            if is_blocked:
                return UserPublicShort.model_validate(user)
        
        is_friend = False
        if not is_self and (
            user.privacy_messages == MessagePrivacy.FRIENDS
            or user.privacy_status == StatusPrivacy.FRIENDS
        ):
            rel = await crud_friendship.get_relationship(requester.id, user.id, session)
            is_friend = bool(rel and rel.status == FriendshipStatus.ACCEPTED)
        
        if is_self:
            can_message = True
            can_see_status = True
        else:
            if user.privacy_messages == MessagePrivacy.EVERYONE:
                can_message = True
            elif user.privacy_messages == MessagePrivacy.FRIENDS:
                can_message = is_friend
            else:
                can_message = False
            
            if user.privacy_status == StatusPrivacy.EVERYONE:
                can_see_status = True
            elif user.privacy_status == StatusPrivacy.FRIENDS:
                can_see_status = is_friend
            else:
                can_see_status = False
        
        public = UserPublic.model_validate(user)
        public.can_message = can_message
        public.is_online = ws_manager.is_online(user.id) if can_see_status else None
        public.last_seen_at = user.last_seen_at if can_see_status else None
        if not is_self:
            public.privacy_messages = None
            public.privacy_status = None
        return public
        
    async def update_user(
        self,
        requester: User, # Т.к. requester_id приходит из валидного JWT-токена, то мы не должны ничего перепроверять
        user_update: UserUpdate,
        session: AsyncSession
    ) -> UserPublic:
        """Обновление профиля пользователя и его настроек приватности в том числе

        Аргументы:
            requester (User): Пользователя, запрашивающий обновление профиля
            user_update (UserUpdate): Данные для обновления, получаемые из API
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            EmailTaken: Email занят
            UsernameTaken: Имя пользователя занято
            AppException: Общее исключение приложения

        Возвращает:
            UserPublic: Изменённый пользователь 
        """
        try:
            result = await crud_user.update(requester, user_update, session)
        except exc.IntegrityError as ex:
            
            if "uq_users_email" in str(ex.orig):
                raise EmailTaken()
            elif "uq_users_username" in str(ex.orig):
                raise UsernameTaken()
            else:
                print(f"Database Integrity Error: {str(ex.orig)}") 
                raise AppException()
            
        public = UserPublic.model_validate(result)
        public.is_online = ws_manager.is_online(result.id)
        return public
        
    async def update_avatar(
        self,
        requester: User,
        file: UploadFile,
        background_tasks: BackgroundTasks,
        session: AsyncSession
    ) -> UserPublic:
        
        new_storage_key = await media_service.upload_avatar(file)
        old_storage_key = requester.avatar_storage_key
        
        requester.avatar_storage_key = new_storage_key
        await session.commit()
        await session.refresh(requester)
        
        if old_storage_key:
            background_tasks.add_task(media_service.delete_avatar, old_storage_key)
        public = UserPublic.model_validate(requester)
        public.is_online = ws_manager.is_online(requester.id)
        return public
        
    async def delete_user(
        self,
        requester: User,
        session: AsyncSession,
        background_tasks: BackgroundTasks | None = None
    ) -> bool:
        """Удаление пользователя из базы данных. Подразумевается удаление только своего профиля.
        Сообщения пользователя остаются в чатах без автора (sender_id = NULL). Из групповых чатов
        пользователь выходит штатно (с передачей владения), опустевшие чаты удаляются

        Аргументы:
            requester (User): Пользователь, запрашивающий удаление
            session (AsyncSession): Сессия для работы с БД
            background_tasks (BackgroundTasks | None, optional): Фоновые задачи для удаления файлов. По умолчанию None

        Возвращает:
            bool: Результат операции
        """
        for chat in await crud_chat.read_users_chat(requester.id, session):
            if chat.type == ChatType.GROUP:
                await chat_service.leave_chat(requester, chat.id, session, background_tasks)
                continue
            
            # Личный чат удаляется, только если собеседник уже удалил аккаунт
            members = await crud_chat_member.read_chat_members(chat.id, session)
            if len(members) <= 1:
                await chat_service._remove_chat(chat, session, background_tasks)
        
        avatar_key = requester.avatar_storage_key
        result = await crud_user.delete(requester, session)
        if result and avatar_key and background_tasks:
            background_tasks.add_task(media_service.delete_avatar, avatar_key)
        return result
    
    async def search_users(
        self,
        session: AsyncSession,
        search_query: str  = None,
        page: int = 0
    ) -> List[User]:
        """Список всех пользователей с поддержкой поиска и пагинацией

        Аргументы:
            session (AsyncSession): Сессия для работы с БД
            search_query (str , optional): Поисковый запрос. По умолчанию None
            page (int, optional): Страница в поиске. По умолчанию 0.

        Возвращает:
            List[User]: Список найденных пользователей (как ORM объекты)
        """
        # Я пока не придумал как валидировать что страница корректная...
        return await crud_user.read_users_list(session, search_query, page)
    
    ### Чёрный список
    async def block_user(
        self,
        requester: User,
        target_id: uuid.UUID,
        session: AsyncSession
    ) -> BlockPublic:
        """Блокировка пользователя (аналогия с чёрным списком)

        Аргументы:
            requester (User): Пользователя, кто блокирует
            target_id (uuid.UUID): ID пользователя, которого блокируют
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            UserNotFound: Пользователь не найден в системе
            SelfBlock: Блокировка самого себя
            UserAlreadyBlocked: Пользователь уже заблокирован

        Возвращает:
            BlockPublic: Запись о блокировке
        """
        users = [
            requester,
            await crud_user.read(target_id, session)
        ]
        if not(all(users)):
            raise UserNotFound()
        
        if requester.id == target_id:
            raise SelfBlock()
        
        try:
            block_create = BlockCreate(user_id=requester.id, blocked_user_id=target_id)
            result = await crud_block.create(block_create, session)
        except exc.IntegrityError:
            raise UserAlreadyBlocked()
        
        # Если пользователи были в друзьями/были заявки в друзья, их тоже надо удалять
        relationship = await crud_friendship.get_relationship(requester.id, target_id, session)
        if relationship:
            await self.remove_friendship(requester, relationship.id, session)
            
        return BlockPublic.model_validate(result)
    
    async def unblock_user(
        self,
        requester: User,
        target_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Разблокировка пользователя (по аналогии с удалением из чёрного списка)

        Аргументы:
            requester (User): Пользователь, который хочет убрать другого из чёрного списка
            target_id (uuid.UUID): ID пользователя,  которого хотят добавить в чёрный список
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            UserNotBlocked: Пользователь не заблокирован

        Возвращает:
            bool: Результат операции
        """
        blocked = await crud_block.read(requester.id, target_id, session)
        if not(blocked):
            raise UserNotBlocked()
        
        # То, что пользователи существующие обеспечивалось ещё на этапе создания записи о чёрном списке.
        # Если же blocked пуст, значит записи не было. Если запись есть - значит пользователи точно существовали.
        result = await crud_block.delete(blocked, session)
        return result
    
    async def get_blocked_list(
        self,
        requester: User,
        session: AsyncSession
    ) -> List[Block]:
        """Получения списка всех пользователей, добавленных в чёрный список аккаунта с ID = requester_id

        Аргументы:
            requester (User): Пользователь, запрашивающий свой чёрный список
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Block]: Чёрный список пользователя (как ORM объекты)
        """
        blocked_list = await crud_block.read_block_list(requester.id, session)
        return blocked_list
    

    ### Список друзей
    async def send_friend_request(
        self,
        requester: User,
        target_id: uuid.UUID,
        session: AsyncSession
    ) -> Friendship:
        """Отправка запроса на дружбу другому пользователю

        Аргументы:
            requester (User): Пользователь, который отправляет заявку
            target_id (uuid.UUID): ID пользователя, кому отправится заявка
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            SelfFriendshipRequest: Попытка отправить запрос дружбы самому себе
            UserNotFound: Пользователь не найден
            UserIsBlocked: Отправитель в чёрном списке у получателя
            InvalidFriendshipRequest: Получатель в чёрном списке у отправителя или уже в друзьях
            FriendshipRequestSent: Отправка повторного запроса дружбы
            AppException: Общее исключение приложения

        Возвращает:
            Friendship: Отправленная заявка
        """
        if requester.id == target_id:
            raise SelfFriendshipRequest()
        
        if not await crud_user.read(target_id, session):
            raise UserNotFound()
        
        # Блокировка в любую сторону исключает дружбу
        if await crud_block.read(target_id, requester.id, session):
            raise UserIsBlocked()
        if await crud_block.read(requester.id, target_id, session):
            raise InvalidFriendshipRequest()
        
        # Дабы не плодить сущности и выстроить логику, если уже есть запрос в друзья от таргета
        # То просто сделать это принятием запроса
        relationship = await crud_friendship.get_relationship(requester.id, target_id, session)
        if relationship:
            # Если запрос уже был принят ранее
            if relationship.status == FriendshipStatus.ACCEPTED:
                raise InvalidFriendshipRequest()
            
            # Если запрос на дружбу пытается дважды отправить один и тот же пользователь
            if relationship.requester_id == requester.id:
                raise FriendshipRequestSent()
            
            return await self._perform_accept_friend_request(relationship, session)
        
        friendship_create = FriendshipCreate(
            requester_id=requester.id,
            addressee_id=target_id,
            status=FriendshipStatus.PENDING
        )
        try:
            result = await crud_friendship.create(friendship_create, session)
        except exc.IntegrityError as ex:
            # Параллельная отправка того же запроса
            if "uq_friendships_direction" in str(ex.orig):
                raise FriendshipRequestSent()
            raise AppException()
        
        return result
    
    async def accept_friend_request(
        self,
        requester: User,
        friendship_id: uuid.UUID,
        session: AsyncSession
    ) -> Friendship:
        """Принятие запроса дружбы

        Аргументы:
            requester (User): Пользователь, который принимает запрос
            friendship_id (uuid.UUID): ID запроса
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            InvalidFriendshipRequest: Некорректный запрос
            AppException: Общее исключение приложения

        Возвращает:
            Friendship: Обновлённые отношения между пользователями (двунаправленное)
        """
        friendship_request = await crud_friendship.read(friendship_id, session)
        if not(friendship_request):
            raise InvalidFriendshipRequest()
        
        if friendship_request.addressee_id != requester.id or \
            friendship_request.status != FriendshipStatus.PENDING:
            raise InvalidFriendshipRequest()
        
        return await self._perform_accept_friend_request(friendship_request, session)
    
    async def remove_friendship(
        self,
        requester: User,
        friendship_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Объединённый метод, осуществляющий удаление из друзей и отклонение запроса дружбы

        Аргументы:
            requester (User): Пользователь, удаляющий другого из друзей или отклоняющий запрос
            friendship_id (uuid.UUID): ID записи дружьы
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            InvalidFriendshipRequest: Некорректный запрос

        Возвращает:
            bool: Успех операции
        """
        friendship_request = await crud_friendship.read(friendship_id, session)
        if not(friendship_request):
            raise InvalidFriendshipRequest()
        
        # Решил объединить операцию отмены запроса и удаления из друзей
        # Ибо в результате и так и так надо удалять запись и код почти идентичный выйдет
        if friendship_request.addressee_id != requester.id and \
            friendship_request.requester_id != requester.id:
            raise InvalidFriendshipRequest()
        
        return await crud_friendship.delete(friendship_request, session)
    
    
    async def get_friends(
        self,
        requester: User,
        session: AsyncSession
    ) -> List[Friendship]:
        """Получает список друзей пользователя

        Аргументы:
            requester (User): Пользователь, запрашивающий список
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Friendship]: Список друзей
        """
        friends_list = await crud_friendship.read_user_friends(requester.id, session)
        return friends_list
    
    async def get_friend_requests(
        self,
        requester: User,
        session: AsyncSession
    ) -> FriendRequestsPublic:
        """Получение входящих и исходящих запросов в друзья, ожидающих ответа

        Аргументы:
            requester (User): Пользователь, запрашивающий список
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            FriendRequestsPublic: Входящие и исходящие заявки
        """
        
        return FriendRequestsPublic(
            incoming=await crud_friendship.read_user_requests(requester.id, session),
            outgoing=await crud_friendship.read_user_outgoing_requests(requester.id, session),
        )
    
    
    ### Администраторский функционал.
    async def change_role(
        self,
        requester: User,
        target_id: uuid.UUID,
        user_role: UserChangeRole,
        session: AsyncSession
    ) -> UserPublic:
        """Администраторская функция для изменения роли другого пользователя. Повышение до администратора
        или понижение до обычного пользователя

        Аргументы:
            requester (User): Пользователь, осуществляющий изменение роли
            target_id (uuid.UUID): ID пользователя, чью роль требуется изменить
            user_role (UserChangeRole): Pydantic-схема с одним полем, передающая на какую роль нужно обновить данные
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            NoPermission: Отсутствуют права на выполнение операции
            UserNotFound: Пользователь не найден в системе
            OwnerViolation: Попытка повысить кого-то до создателя или изменить роль создателя

        Возвращает:
            UserPublic: Изменённый пользователь 
        """
        if requester.role < Role.ADMIN:
            raise NoPermission()
        
        user = await crud_user.read(target_id, session)
        if not(user):
            raise UserNotFound()
        
        if user.role == Role.OWNER or user_role.role == Role.OWNER:
            # Создателя нельзя повысить или понизить, как и нельзя выдать данную роль другому
            raise OwnerViolation()
        
        # Как и в чатах: нельзя трогать равного или старшего и выдавать роль не ниже своей
        if user.role >= requester.role or user_role.role >= requester.role:
            raise NoPermission()
        
        # Ошибки unique constraits возникнуть не может, т.к. не меняются unique-данные.
        result = await crud_user.update(user, user_role, session)
        return UserPublic.model_validate(result)
    
    async def toggle_ban(
        self,
        requester: User,
        target_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Переключает состояние учётной записи между "забанен/не забанен". 

        Аргументы:
            requester (User): Отправитель запроса
            target_id (uuid.UUID): ID пользователя, чьё состояние изменяется
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            NoPermission: Отсутствуют права на выполнение операции
            UserNotFound: Пользователь не найден

        Возвращает:
            bool: Успех операции
        """
        if requester.role < Role.ADMIN:
            raise NoPermission()
        
        target = await crud_user.read(target_id, session)
        if not(target):
            raise UserNotFound()
        
        # Забанить можно только младшего по роли (в том числе нельзя забанить себя)
        if target.role >= requester.role:
            raise NoPermission()
        
        ban_status = target.is_active
        user_update = UserAccountStatus(is_active=not(ban_status))
        await user_service.update_user(target, user_update, session)
        return True
        

user_service = UserService()