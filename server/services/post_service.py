from typing import List
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from crud import crud_posts, crud_block, crud_comments, crud_user

from schemas import (
    PostCreate, PostCreatePublic, PostUpdate, PostPublic,
    CommentCreate, CommentUpdate, CommentCreatePublic
)
from db.models import User, Post, Comment
from core.exceptions import (
    PostNotFound, AppException, NoPermission, UserIsBlocked, CommentNotFound, UserNotFound
)
from core.enums import Role

class PostService:
    """Сервисный слой работы с постами, лайками и комментариями"""
    
    async def _get_comment(
        self,
        comment_id: uuid.UUID,
        session: AsyncSession
    ) -> Comment:
        """Вспомогательный метод получения комментария для последующей работы с ним

        Аргументы:
            comment_id (uuid.UUID): ID комментария
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            CommentNotFound: Комментарий не найден

        Возвращает:
            Comment: Комментарий
        """
        
        comment = await crud_comments.read(comment_id, session)
        if not(comment):
            raise CommentNotFound()
        
        return comment
    
    async def _get_posts_list(
        self,
        requester: User,
        offset: int,
        session: AsyncSession,
        user_id: uuid.UUID = None
    ) -> List[Post]:
        """Метод получения списка постов ленты или профиля конкретного пользователя. 
        Чтобы не дублировать код. Если ID пользователя не передан, то будет получена просто лента.

        Аргументы:
            requester (User): Отправитель запроса
            offset (int): Сдвиг для пагинации
            session (AsyncSession): Сессия для работы с БД
            user_id (uuid.UUID, optional): ID пользователя, чьи публикации необходимо получить. По умолчанию None.

        Returns:
            List[Post]: Список публикаций
        """
        if user_id:
            posts = await crud_posts.read_posts(user_id, requester.id, session, offset)
        else:
            posts = await crud_posts.get_feed(requester.id, session, offset)
            
        response = []
        for post_data, is_liked in posts:
            post = PostPublic.model_validate(post_data)
            post.is_liked = is_liked
            response.append(post)
        return response
    
    ### Посты
    async def create_post(
        self,
        requester: User,
        post_data: PostCreatePublic,
        session: AsyncSession
    ) -> Post:
        """Создаёт публикацию на странице пользователя

        Аргументы:
            requester (User): Пользователь, отправивший запрос
            post_data (PostCreatePublic): Данные поста
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            AppException: Общее исключение приложения

        Возвращает:
            Post: Созданная публикация
        """
        
        # Автора доверять пользователю не стоит
        post_create = PostCreate(
            **post_data.model_dump(),
            author_id=requester.id
        )
        
        try:
            result = await crud_posts.create(post_create, session)
        except Exception:
            raise AppException()
        return result
    
    async def update_post(
        self,
        requester: User,
        post_id: uuid.UUID,
        post_update: PostUpdate,
        session: AsyncSession
    ) -> Post:
        """Обновляет содержимое публикации

        Аргументы:
            requester (User): Отправитель запроса
            post_id (uuid.UUID): ID поста
            post_update (PostUpdate): Новое содержимое
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PostNotFound: Пост не найден
            NoPermission: Нет прав на операцию

        Возвращает:
            Post: Обновлённая публикация
        """
        
        post = await crud_posts.read(post_id, session)
        if not(post):
            raise PostNotFound()
        
        # Пост может изменять только автор
        if post.author_id != requester.id:
            raise NoPermission()
        
        result = await crud_posts.update(post, post_update, session)
        return result
    
    async def get_feed(
        self,
        requester: User,
        offset: int,
        session: AsyncSession
    ) -> List[Post]:
        """Возвращает ленту публикаций.
        Сюда входят только посты за авторством друзей запрашивающего.

        Аргументы:
            requester (User): Отправитель запроса
            offset (int): Сдвиг от начала
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Post]: Список публикаций
        """
        
        return await self._get_posts_list(requester, offset, session)
    
    async def get_user_posts(
        self,
        requester: User,
        user_id: uuid.UUID,
        offset: int,
        session: AsyncSession
    ) -> List[Post]:
        """Возвращает список постов, опубликованных пользователем

        Аргументы:
            requester (User): Отправитель запроса
            user_id (uuid.UUID): ID пользователя, чьи посты нужно получить
            offset (int): Сдвиг от начала
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            UserNotFound: Пользователь не найден
            UserIsBlocked: Отправитель заблокирован автором

        Возвращает:
            List[Post]: Список публикаций
        """
        
        if not await crud_user.read(user_id, session):
            raise UserNotFound()
        
        is_blocked = await crud_block.read(user_id, requester.id, session)
        if is_blocked:
            raise UserIsBlocked()
        return await self._get_posts_list(requester, offset, session, user_id)
    
    async def get_post(
        self,
        requester: User,
        post_id: uuid.UUID,
        session: AsyncSession
    ) -> Post:
        """Возвращает конкретную запись пользователя

        Аргументы:
            requester (User): Отправитель запроса
            post_id (uuid.UUID): ID публикации
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PostNotFound: Запись не найдена
            UserIsBlocked: Отправитель заблокирован автором

        Возвращает:
            Post: Публикация
        """
        
        post = await crud_posts.read(post_id, session)
        if not(post):
            raise PostNotFound()
        
        is_blocked = await crud_block.read(post.author_id, requester.id, session)
        if is_blocked:
            raise UserIsBlocked()
        
        return post
    
    async def delete_post(
        self,
        requester: User,
        post_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Удаляет публикацию. Доступно или автору, или пользователю с правами администратора и
        выше.

        Аргументы:
            requester (User): Отправитель запроса
            post_id (uuid.UUID): ID публикации
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PostNotFound: Публикция не найдена
            NoPermission: Нет прав на выполнение операции

        Возвращает:
            bool: Успех операции
        """
        
        post = await crud_posts.read(post_id, session)
        if not(post):
            raise PostNotFound()
        
        if requester.id != post.author_id and requester.role < Role.ADMIN:
            raise NoPermission()
        
        result = await crud_posts.delete(post, session)
        return result
    
    ### Лайки
    async def toggle_like(
        self,
        requester: User,
        post_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Ставит или убирает лайк под публикацикй

        Аргументы:
            requester (User): Отправитель запроса
            post_id (uuid.UUID): ID публикации
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PostNotFound: Публикация не найдена
            UserIsBlocked: Отправитель заблокирован автором

        Возвращает:
            bool: Поставлен или убран лайк
        """
        
        await self.get_post(requester, post_id, session)
        
        result = await crud_posts.toggle_like(post_id, requester.id, session)
        return result
    
    ### Комментарии
    async def read_comments(
        self,
        requester: User,
        post_id: uuid.UUID,
        offset: int,
        session: AsyncSession
    ) -> List[Comment]:
        """Получает список комментариев под постом

        Аргументы:
            requester (User): Отправитель запроса
            post_id (uuid.UUID): ID публикации
            offset (int): Сдвиг от начала для пагинации
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            PostNotFound: Запись не найдена
            UserIsBlocked: Отправитель заблокирован автором

        Возвращает:
            List[Comment]: Список комментариев
        """
        
        await self.get_post(requester, post_id, session)
        return await crud_comments.read_comments(post_id, session, offset)
    
    async def create_comment(
        self,
        requester: User,
        comment_data: CommentCreatePublic,
        session: AsyncSession
    ) -> Comment:
        """Отправка комментария под публикацию.

        Аргументы:
            requester (User): Отправитель запроса
            comment_data (CommentCreatePublic): Обновлённые данные
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            Comment: Отправленный комментарий
        """
        
        await self.get_post(requester, comment_data.post_id, session)
        comment_create = CommentCreate(
            **comment_data.model_dump(),
            user_id=requester.id
        )
        return await crud_comments.create(comment_create, session)
    
    async def update_comment(
        self,
        requester: User,
        comment_id: uuid.UUID,
        comment_data: CommentUpdate,
        session: AsyncSession
    ) -> Comment:
        """Обновление содержимого комментария

        Аргументы:
            requester (User): Отправитель запроса
            comment_id (uuid.UUID): ID комментария
            comment_data (CommentUpdate): Обновлённое содержимое
            session (AsyncSession): Сессия для работы с БД

        Исключения:
            NoPermission: Отстутствие прав на выполнение операции

        Returns:
            Comment: Комментарий
        """
        
        comment = await self._get_comment(comment_id, session)
        if comment.user_id != requester.id:
            raise NoPermission()
        return await crud_comments.update(comment, comment_data, session)
    
    async def delete_comment(
        self,
        requester: User,
        comment_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Удаление комментария из под поста

        Аргументы:
            requester (User): Отправитель запроса
            comment_id (uuid.UUID): ID комментария
            session (AsyncSession): Сессия для работы с БД
            
        Исключения:
            CommentNotFound: Комментарий не найден
            NoPermission: Отсутствие прав на выполнение операции

        Возвращает:
            bool: Успех операции
        """
        
        comment = await self._get_comment(comment_id, session)
        if comment.user_id != requester.id and requester.role < Role.ADMIN:
            raise NoPermission()
        
        return await crud_comments.delete(comment, session)
    
post_service = PostService()