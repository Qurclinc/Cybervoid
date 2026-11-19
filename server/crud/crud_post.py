from typing import List, Tuple
import uuid
from sqlalchemy import select, exc, delete
from sqlalchemy.ext.asyncio import AsyncSession

from .crud import CRUD
from db.models import Post, PostLike, Friendship
from core.enums import FriendshipStatus

class CrudPost(CRUD[Post]):
    """Операции с БД в отношении постов
    """
    
    def __init__(self):
        super().__init__(Post)
        
    async def get_feed(
        self,
        user_id: uuid.UUID,
        session: AsyncSession,
        offset: int = 0,
        limit: int = 15,
    ) -> List[Tuple[Post, bool]]:
        """Получает ленту пользователя. Посты в ленте принадлежат только друзьям

        Аргументы:
            user_id (uuid.UUID): ID того, кто запросил ленту
            session (AsyncSession): Сессия для работы с БД
            offset (int, optional): Сдвиг для пагинации постов. По умолчанию 0.
            limit (int, optional): Максимум получаемых записей. По умолчанию 15.

        Возвращает:
            Tuple[List[Post], bool]: Список постов
        """
        
        # Подзапрос: ID всех друзей пользователя
        friends_sq = select(Friendship.addressee_id).where(
            Friendship.requester_id == user_id,
            Friendship.status == FriendshipStatus.ACCEPTED
        ).union(
            select(Friendship.requester_id).where(
                Friendship.addressee_id == user_id,
                Friendship.status == FriendshipStatus.ACCEPTED
            )
        )
        
        # Подзапрос есть ли лайк на посте от пользователя
        is_like_sq = select(1).where(
            PostLike.post_id == Post.id,
            PostLike.user_id == user_id
        ).exists()
        
        query = (
            select(Post, is_like_sq.label("is_liked"))
            .where(Post.author_id.in_(friends_sq))
            .order_by(Post.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        
        result = await session.execute(query)
        feed = result.all()
        return feed
    
    async def read_posts(
        self,
        user_id: uuid.UUID,
        viewer_id: uuid.UUID,
        session: AsyncSession,
        offset: int = 0,
        limit: int = 15,
    ) -> List[Tuple[Post, bool]]:
        """Получает посты конкретного пользователя

        Аргументы:
            user_id (uuid.UUID): ID пользователя, чьи посты необходимо получить
            viewer_id (uuid.UUID): ID того, кто смотрит посты (для отметки лайков)
            session (AsyncSession): Сессия для работы с БД
            offset (int, optional): Сдвиг для пагинации. По умолчанию 0.
            limit (int, optional): Максимум получаемых за раз записей. По умолчанию 15.

        Возвращает:
            Tuple[List[Post], bool]: Список постов
        """
        
        is_like_sq = (
            select(1).where(
                PostLike.post_id == Post.id,
                PostLike.user_id == viewer_id
            ).exists()
        )
        
        query = (
            select(Post, is_like_sq.label("is_liked"))
            .where(Post.author_id == user_id)
            .order_by(Post.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        
        result = await session.execute(query)
        posts = result.all()
        return posts

        
    async def toggle_like(
        self,
        post_id: uuid.UUID,
        user_id: uuid.UUID,
        session: AsyncSession
    ) -> bool:
        """Ставит лайк, если его нет. Убирает, если уже стоит. Возвращает True если поставлен
        и False если убран

        Аргументы:
            post_id (uuid.UUID): ID поста, на который ставится лайк
            user_id (uuid.UUID): ID пользователя, который ставит лайк
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            bool: Поставлен или убран лайк
        """
        
        like = PostLike(post_id=post_id, user_id=user_id)
        session.add(like)
        
        try:
            await session.commit()
            return True # Лайк успешно поставлен (триггер сам увеличит счётчик)
        except exc.IntegrityError:
            await session.rollback()
            
            # Ошибка целостности (в частности нарушения уникальности) означает что лайк уже поставлен
            query = delete(PostLike).where(
                PostLike.post_id == post_id,
                PostLike.user_id == user_id
            )
            await session.execute(query)
            await session.commit()
            return False # Лайк убран (триггер сам уменьшит счётчик)
        
crud_posts = CrudPost()