import datetime as dt
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from db.db_helper import db_helper
from db.models import User
from schemas import DashboardStatistics
from security.dependencies import auth
from services.statistics_service import statistics_service

router = APIRouter(prefix="/dashboard", tags=["Admin"])


@router.get(
    "/statistics",
    summary="Статистика активности платформы за период",
    description="Возвращает количество написанных сообщений, опубликованных записей и новых пользователей за заданный период с разбивкой по дням. Доступно только администраторам.",
    responses={
        400: {"description": "Некорректный диапазон дат"},
        401: {"description": "Неавторизованный доступ"},
        403: {"description": "Нет прав администратора"},
    },
)
@router.get("/", include_in_schema=False)
async def get_dashboard_statistics(
    date_from: dt.datetime | None = Query(None, description="Начало периода (ISO 8601)"),
    date_to: dt.datetime | None = Query(None, description="Конец периода (ISO 8601)"),
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session),
) -> DashboardStatistics:
    return await statistics_service.get_statistics(
        requester=current_user,
        session=session,
        date_from=date_from,
        date_to=date_to,
    )