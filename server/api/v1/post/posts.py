from typing import List
import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from security.dependencies import auth
from db.models import User
from db.db_helper import db_helper
from services.post_service import post_service
from schemas import (
    PostCreatePublic, PostUpdate, PostPublic
)
from websocket import events

router = APIRouter(tags=["Post"])


@router.get(
    "/feed",
    summary="Лента новостей",
    description="Возвращает посты друзей с учетом пагинации (offset). Отсортировано по убыванию времени создания.",
    responses={
        401: {"description": "Не авторизован"}
    }
)
async def get_feed(
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> List[PostPublic]:
    return await post_service.get_feed(current_user, offset, session)

@router.get(
    "/{user_id}",
    summary="Посты пользователя",
    description="Возвращает список публикаций конкретного пользователя.",
    responses={
        400: {"description": "Пользователь заблокировал вас (UserIsBlocked)"},
        404: {"description": "Пользователь не найден"}
    }
)
async def get_posts(
    user_id: uuid.UUID,
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> List[PostPublic]:
    return await post_service.get_user_posts(current_user, user_id, offset, session)

@router.post(
    "/",
    summary="Создать публикацию",
    description="Создает новый пост от имени текущего пользователя.",
    responses={
        400: {"description": "Ошибка при создании поста (AppException)"}
    }
)
async def upload_post(
    post_data: PostCreatePublic,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> PostPublic:
    post = await post_service.create_post(current_user, post_data, session)
    await events.post_created(post.id, current_user.id, session)
    return post

@router.put(
    "/{post_id}",
    summary="Редактировать публикацию",
    description="Обновляет заголовок или текст публикации. Доступно только автору.",
    responses={
        403: {"description": "Нет прав на редактирование чужого поста"},
        404: {"description": "Пост не найден"}
    }
)
async def update_post(
    post_id: uuid.UUID,
    post_data: PostUpdate,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> PostPublic:
    return await post_service.update_post(current_user, post_id, post_data, session)

@router.delete(
    "/{post_id}",
    summary="Удалить публикацию",
    description="Удаляет пост. Доступно автору или администратору.",
    responses={
        403: {"description": "Нет прав на удаление"},
        404: {"description": "Пост не найден"}
    }
)
async def delete_post(
    post_id: uuid.UUID,
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> bool:
    return await post_service.delete_post(current_user, post_id, session)

