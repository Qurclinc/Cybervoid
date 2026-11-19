from typing import List, Tuple
import uuid
from sqlalchemy import select, exc
from sqlalchemy.ext.asyncio import AsyncSession

from .crud import CRUD
from db.models import Comment

class CrudComments(CRUD[Comment]):
    """Операции с БД в отношении комментариев под постами"""
    
    def __init__(self):
        super().__init__(Comment)
        
    async def read_comments(
        self,
        post_id: uuid.UUID,
        session: AsyncSession,
        offset: int = 0,
        limit: int = 15,
    ) -> List[Comment]:
        """Получает список комментариев под постом. Поддерживает offset-пагинацию.

        Аргументы:
            post_id (uuid.UUID): ID поста, под которым требуется прочитать комментарии
            session (AsyncSession): Сессия для работы с БД
            offset (int, optional): Сдвиг для пагинации постов. По умолчанию 0.
            limit (int, optional): Максимум получаемых записей. По умолчанию 15.

        Возвращает:
            List[Comment]]: Список комментариев
        """
        
        query = (
            select(Comment)
            .where(Comment.post_id == post_id)
            .offset(offset)
            .limit(limit)
        )
        result = await session.execute(query)
        comments = result.scalars().all()
        return comments

        
        
crud_comments = CrudComments()