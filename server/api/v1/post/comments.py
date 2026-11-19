from typing import List
import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from security.dependencies import auth
from db.models import User
from db.db_helper import db_helper
from services.post_service import post_service
from schemas import (
    CommentCreatePublic, CommentPublic, CommentUpdate
)

router = APIRouter(prefix="/comment", tags=["Comments"])

@router.get(
    "/{post_id}",
    summary="Получить комментарии",
    description="Загружает комментарии под постом с поддержкой offset-пагинации.",
    responses={
        400: {"description": "Пользователь заблокировал вас (UserIsBlocked)"},
        404: {"description": "Пост не найден"}
    }
)
async def get_comments(
    post_id: uuid.UUID,
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> List[CommentPublic]:
    return await post_service.read_comments(current_user, post_id, offset, session)

@router.post(
    "/",
    summary="Отправить комментарий",
    description="Добавляет комментарий к публикации. Счётчики обновляются триггером БД.",
    responses={
        400: {"description": "Пользователь заблокировал вас (UserIsBlocked)"},
        404: {"description": "Пост не найден"}
    }
)
async def send_comment(
    # post_id: uuid.UUID,
    comment_data: CommentCreatePublic,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> CommentPublic:
    return await post_service.create_comment(current_user, comment_data, session)

@router.put(
    "/{comment_id}",
    summary="Редактировать комментарий",
    description="Обновляет текст отправленного комментария. Доступно только автору.",
    responses={
        403: {"description": "Нет прав на изменение чужого комментария"},
        404: {"description": "Комментарий не найден"}
    }
)
async def update_comment(
    comment_id: uuid.UUID,
    comment_data: CommentUpdate,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> CommentPublic:
    return await post_service.update_comment(current_user, comment_id, comment_data, session)

@router.delete(
    "/{comment_id}",
    summary="Удалить комментарий",
    description="Удаляет комментарий. Доступно автору или администратору.",
    responses={
        403: {"description": "Нет прав на удаление"},
        404: {"description": "Комментарий не найден"}
    }
)
async def delete_comment(
    comment_id: uuid.UUID,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> bool:
    return await post_service.delete_comment(current_user, comment_id, session)

