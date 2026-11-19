from typing import List
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from db.models import User
from .crud import CRUD

class CrudUser(CRUD[User]):
    """Класс для атомарных операций с пользователями"""
    
    def __init__(self):
        super().__init__(User)
        self.limit = 10 # Для пагинации. Максимум 10 пользователей на странице
    async def read_by_login(
        self,
        login: str,
        session: AsyncSession
    ) -> User | None:
        """Возвращает пользователя, получая из базы по его уникальному имени или почте

        Аргументы:
            login (str): Логин пользователя
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            User | None: Пользователя или None
        """
        result = await session.execute(
            select(User)
            .where(
                or_(
                    User.username==login,
                    User.email==login
                )
            )
        )
        user = result.scalar_one_or_none()
        return user
    
    async def read_existing_ids(
        self,
        user_ids: List[uuid.UUID],
        session: AsyncSession
    ) -> List[uuid.UUID]:
        """Возвращает те ID из переданных, которым соответствуют существующие пользователи

        Аргументы:
            user_ids (List[uuid.UUID]): Проверяемые ID
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[uuid.UUID]: Существующие ID
        """
        if not user_ids:
            return []
        result = await session.execute(select(User.id).where(User.id.in_(user_ids)))
        return list(result.scalars().all())
    
    async def read_users_list(
        self,
        session: AsyncSession,
        search_query: str | None = None,
        page: int = 0
    ) -> List[User] | None:
        """Возвращает список пользователей из базы данных

        Аргументы:
            session (AsyncSession): Сессия для работы с БД
            search_query (str | None, optional): Поисковый запрос. По умолчанию None
            page (int, optional): Номер страницы списка пользователей. По умолчанию 0

        Возвращает:
            List[User] | None: Список пользователей или None
        """
        query = select(User)
        
        if search_query:
            query = query.where(
                or_(
                    User.username.icontains(search_query, autoescape=True),
                    User.display_name.icontains(search_query, autoescape=True),
                )
            )
        
        query = (
            query
            .order_by(User.created_at, User.id)
            .offset(page * self.limit)
            .limit(self.limit)
        )
        
        result = await session.execute(query)
        users = result.scalars().all()
        return list(users)
    
crud_user = CrudUser()