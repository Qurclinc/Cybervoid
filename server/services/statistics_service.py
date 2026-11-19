import datetime as dt
from sqlalchemy import select, func, not_
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import User, Message, Post
from core.enums import Role
from core.exceptions import NoPermission
from schemas import Period

# Решил основную логику и запросы описать прямо здесь, не желая плодить новые абстракции ради абстракций

class StatisticsService:
    
    async def get_count(
        self,
        requester: User,
        period: Period,
        session: AsyncSession
    ) -> int:
        if requester.role < Role.ADMIN:
            raise NoPermission()
        
        result = []
        for cls in (User, Message, Post):
            query = (
                select(func.count())
                .select_from(cls)
                .where(
                    cls.created_at >= period.before,
                    cls.created_at <= period.after
                )
            )
            resp = await session.execute(query)
            result.append(resp.scalar_one())
            
        return result
    
    
    async def get_all_statistics(
        self,
        requester: User,
        period: Period,
        session: AsyncSession
    ):
        user_stats = await self.get_users_count(requester, period, session)
        