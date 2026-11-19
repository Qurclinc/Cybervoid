import uuid
from sqlalchemy.ext.asyncio import AsyncSession

from fastapi import APIRouter, Depends
from security.dependencies import auth
from db.models import User
from db.db_helper import db_helper

from services.post_service import post_service

router = APIRouter(prefix="/like", tags=["Post"])

@router.post(
    "/{post_id}",
    summary="Поставить или убрать лайк",
    description="Работает как тумблер: если лайк не стоял — ставит, если стоял — убирает. Счётчики обновляются триггерами БД.",
    responses={
        404: {"description": "Пост не найден"}
    }
)
async def toggle_like(
    post_id: uuid.UUID,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> bool:
    return await post_service.toggle_like(current_user, post_id, session)