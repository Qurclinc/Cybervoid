"""Основные взаимодействия с собственным профилем
"""

from typing import List
import uuid
from fastapi import APIRouter, Depends, UploadFile, BackgroundTasks, File, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from services.user_service import user_service
from core.config import settings
from security.dependencies import auth, COOKIE_NAME
from schemas import UserPublic, UserUpdate, UserPublicShort, UserChangeRole
from db.db_helper import db_helper
from db.models import User


router = APIRouter(tags=["User"])

@router.get(
    "/list",
    summary="Поиск и список пользователей",
    description="Поддерживает постраничную пагинацию и поисковый запрос (по никнейму или отображаемому имени)."
)
async def get_users_list(
    search_query: str | None = Query(None, max_length=64),
    page: int = Query(0, ge=0),
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> List[UserPublicShort]:
    return await user_service.search_users(session, search_query, page)



@router.get(
    "/me",
    summary="Получить профиль текущего авторизованного пользователя"
)
async def my_profile(
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> UserPublic:
    return await user_service.get_user(current_user, current_user.id, session)



@router.delete(
    "/me",
    summary="Удалить свой аккаунт",
    description="Сообщения остаются в чатах без автора (sender_id = null). Из групповых чатов "
                "выполняется выход с передачей владения. Кука сессии удаляется."
)
async def delete_profile(
    response: Response,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    result = await user_service.delete_user(current_user, session, background_tasks)
    if result:
        response.delete_cookie(
            key=COOKIE_NAME,
            httponly=True,
            secure=settings.COOKIE_SECURE,
            samesite="lax",
        )
    return result



@router.put(
    "/me",
    summary="Обновить данные своего профиля",
    responses={
        400: {"description": "Email или Username уже занят другим пользователем"}
    }
)
async def update_profile(
    user_data: UserUpdate,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> UserPublic:
    return await user_service.update_user(current_user, user_data, session)


@router.put(
    "/avatar",
    summary="Обновить аватар",
    description="Принимает изображение (jpeg, png, gif, webp) размером до 5 МБ.",
    responses={
        413: {"description": "Файл слишком большой"},
        415: {"description": "Файл не является изображением"}
    }
)
async def upload_avatar(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    session: AsyncSession = Depends(db_helper.get_session),
    current_user: User = Depends(auth)
) -> UserPublic:
    return await user_service.update_avatar(current_user, file, background_tasks, session)


@router.post(
    "/{target_id}/ban",
    summary="Забанить или разбанить пользователя",
    description="Переключает состояние учётной записи (is_active). Доступно администраторам и владельцу для младших по роли.",
    responses={
        403: {"description": "Недостаточно прав для этой операции"},
        404: {"description": "Пользователь не найден"}
    }
)
async def toggle_user_ban(
    target_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> UserPublic | UserPublicShort:
    await user_service.toggle_ban(current_user, target_id, session)
    return await user_service.get_user(current_user, target_id, session)


@router.put(
    "/{target_id}/role",
    summary="Изменить роль пользователя",
    description="Повышение до администратора или понижение до обычного пользователя. Доступно владельцу (OWNER).",
    responses={
        400: {"description": "Нарушение прав владельца"},
        403: {"description": "Недостаточно прав для этой операции"},
        404: {"description": "Пользователь не найден"}
    }
)
async def change_user_role(
    target_id: uuid.UUID,
    role_data: UserChangeRole,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> UserPublic:
    updated = await user_service.change_role(current_user, target_id, role_data, session)
    result = await user_service.get_user(current_user, target_id, session)
    return result if isinstance(result, UserPublic) else updated


@router.get(
    "/{target_id}",
    summary="Получить публичный профиль пользователя по ID",
    description="Если пользователь заблокирован, вернется сокращенная версия профиля (UserPublicShort).",
    responses={
        404: {"description": "Пользователь не найден"}
    }
)
async def get_user(
    target_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> UserPublic | UserPublicShort:
    return await user_service.get_user(current_user, target_id, session)