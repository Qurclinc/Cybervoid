from typing import List
import uuid
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from .crud import CRUD
from db.models import ChatMember

class CrudChatMember(CRUD[ChatMember]):
    """Класс для атомарных операций с участниками чата"""
    def __init__(self):
        super().__init__(ChatMember)
        
    async def read(
        self,
        user_id: uuid.UUID,
        chat_id: uuid.UUID,
        session: AsyncSession
    ) -> ChatMember | None:
        """Получение участника чата

        Аргументы:
            user_id (uuid.UUID): ID пользователя
            chat_id (uuid.UUID): ID чата
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            ChatMember: Участник чата
        """
        query = select(ChatMember).where(
            ChatMember.chat_id == chat_id,
            ChatMember.user_id == user_id
        )
        result = await session.execute(query)
        member = result.scalar_one_or_none()
        return member
        
    async def read_chat_members(
        self,
        chat_id: uuid.UUID,
        session: AsyncSession
    ) -> List[ChatMember]:
        """Получение списка всех пользователей в чате

        Аргументы:
            chat_id (uuid.UUID): ID чата, список пользователей которого нужно получить
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[ChatMember]: Список участников чата
        """
        query = select(ChatMember).where(ChatMember.chat_id==chat_id)
        result = await session.execute(query)
        members_list = result.scalars().all()
        return list(members_list)
    
crud_chat_member = CrudChatMember()