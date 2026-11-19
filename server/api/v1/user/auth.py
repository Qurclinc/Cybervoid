"""Управление сессией пользователя: создание аккаунта (регистрация), вход в учётную запись,
установка JWT-токена сессии, а также выход из аккаунта
"""

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from core.exceptions import UserInactive, WrongCredentials
from schemas import UserLogin, UserRegister, UserPublic
from security.jwt import create_access_token
from security.security import verify_password_hash, DUMMY_HASH
from security.dependencies import auth, COOKIE_NAME
from db.db_helper import db_helper
from db.models import User
from crud.crud_user import crud_user
from services.user_service import user_service

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post(
    "/register",
    summary="Регистрация нового пользователя",
    responses={
        400: {"description": "Пароли не совпадают, либо email/username уже занят"}
    }
)
async def register_user(
    user_data: UserRegister,
    session: AsyncSession = Depends(db_helper.get_session)
) -> UserPublic:
    return await user_service.register(user_data, session)



@router.post(
    "/login",
    summary="Вход в систему (Авторизация)",
    description="Проверяет учетные данные и устанавливает HttpOnly куку 'access_token'. "
                "Несуществующий логин и неверный пароль неразличимы (403).",
    responses={
        403: {"description": "Неверный логин/пароль или учетная запись отключена"}
    }
)
async def login(
    login_data: UserLogin,
    response: Response,
    session: AsyncSession = Depends(db_helper.get_session)
):
    login, password = login_data.login, login_data.password
    
    user = await crud_user.read_by_login(login, session)
    
    # Хеш проверяется и для несуществующего логина, чтобы ответы не отличались ни кодом, ни временем
    password_hash = user.password_hash if user else DUMMY_HASH
    if not(await verify_password_hash(password, password_hash)) or not(user):
        raise WrongCredentials()
    
    # О блокировке сообщается только знающему пароль
    if not(user.is_active):
        raise UserInactive()
    
    token = create_access_token({"sub": str(user.id)})
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        max_age=settings.JWT_EXPIRATION_DAYS * 24 * 60 * 60
    )
    
    return {"message": "Успешная авторизация"}

@router.post(
    "/logout",
    summary="Выход из системы",
    responses={
        401: {"description": "Неавторизован"}
    }
)
async def logout(
    response: Response,
    current_user: User = Depends(auth)
):
    response.delete_cookie(
        key=COOKIE_NAME,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
    )
    return {"message": "Успешный выход из аккаунта"}