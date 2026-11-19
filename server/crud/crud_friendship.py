import uuid
from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_
from db.models import Friendship
from .crud import CRUD
from core.enums import FriendshipStatus

class CrudFriendship(CRUD[Friendship]):
    """Класс для операций с друзьями"""
    
    def __init__(self):
        super().__init__(Friendship)
        
    async def get_relationship(
        self,
        user_id1: uuid.UUID,
        user_id2: uuid.UUID,
        session: AsyncSession
    ) -> Friendship | None:
        """Операция получения записи отношений между пользователями

        Аргументы:
            user_id1 (uuid.UUID): ID одного участника отношений
            user_id2 (uuid.UUID): ID другого участника отношений
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            Friendship | None: Запись об отношениях
        """
        
        # Неважно, кто кому отправил заявку. Важно, есть ли она
        result = await session.execute(
            select(Friendship)
            .where(
                or_(
                    and_(
                        Friendship.requester_id == user_id1,
                        Friendship.addressee_id == user_id2
                    ),
                    and_(
                        Friendship.requester_id == user_id2,
                        Friendship.addressee_id == user_id1
                    )
                )
            )
        )
        relationship = result.scalar_one_or_none()
        return relationship
    
    async def read_user_friends(
        self,
        user_id: uuid.UUID,
        session: AsyncSession,
    ) -> List[Friendship]:
        """Получает список записей принятых заявок в друзья (друзей) пользователя

        Аргументы:
            user_id (uuid.UUID): ID пользователя
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Friendship]: Список принятых заявок
        """
        
        # Неважно кто её отправлял. Важно что она принята
        query = select(Friendship).where(
            or_(
                Friendship.requester_id == user_id,
                Friendship.addressee_id == user_id
            ),
            Friendship.status == FriendshipStatus.ACCEPTED
        )
        
        result = await session.execute(query)
        friends_list = result.scalars().all()
        return list(friends_list)
    
    async def read_user_requests(
        self,
        user_id: uuid.UUID,
        session: AsyncSession
    ) -> List[Friendship]:
        """Получает список заявок в друзья, отправленных пользователю

        Аргументы:
            user_id (uuid.UUID): ID пользователя
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Friendship]: Список заявок в состоянии, требующем ответа
        """
        query = select(Friendship).where(
            Friendship.addressee_id == user_id,
            Friendship.status == FriendshipStatus.PENDING
        )
        
        result = await session.execute(query)
        friends_list = result.scalars().all()
        return list(friends_list)
    
    async def read_user_outgoing_requests(
        self,
        user_id: uuid.UUID,
        session: AsyncSession
    ) -> List[Friendship]:
        """Получает список заявок в друзья, отправленных пользователем и ещё не принятых

        Аргументы:
            user_id (uuid.UUID): ID пользователя
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Friendship]: Список отправленных заявок
        """
        query = select(Friendship).where(
            Friendship.requester_id == user_id,
            Friendship.status == FriendshipStatus.PENDING
        )
        
        result = await session.execute(query)
        return list(result.scalars().all())
    
crud_friendship = CrudFriendship()