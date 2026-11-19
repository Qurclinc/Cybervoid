from typing import List
import uuid
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from .crud import CRUD
from db.models import Block

class CrudBlock(CRUD[Block]):
    """Класс для атомарных операций с чёрным списком"""
    def __init__(self):
        super().__init__(Block)
        
    async def read(
        self,
        user_id: uuid.UUID,
        blocked_user_id: uuid.UUID,
        session: AsyncSession
    ) -> Block | None:
        """Атомарная операция проверки, находится ли blocked_user_id в чёрном списке у user_id

        Аргументы:
            user_id (uuid.UUID): ID пользователя, который блокирует
            blocked_user_id (uuid.UUID): ID пользователя, которого блокируют
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            Block | None: Запись о нахождении в чёрном списке или None при её отсутствии
        """
        query = select(Block).where(
            and_(            
                Block.user_id == user_id,
                Block.blocked_user_id == blocked_user_id
            )
        )
        result = await session.execute(query)
        is_blocked = result.scalar_one_or_none()
        return is_blocked
        
    async def read_block_list(
        self,
        user_id: uuid.UUID,
        session: AsyncSession
    ) -> List[Block] | None:
        """Получение списка всех пользователей в чёрном списке

        Аргументы:
            user_id (uuid.UUID): ID пользователя, чей чёрным список нужно посмотреть
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[Block] | None: Список записей с заблокированными пользователями или None (при отсутствии записей)
        """
        query = select(Block).where(Block.user_id==user_id)
        result = await session.execute(query)
        block_list = result.scalars().all()
        return list(block_list)
    
crud_block = CrudBlock()