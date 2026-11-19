import uuid
from urllib.parse import urlparse
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import (
    Request, HTTPException, status, Depends, WebSocket, Query,
    WebSocketException
)

from .jwt import decode_access_token

from core.config import settings
from db import db_helper
from db.models import User
from crud import crud_user

COOKIE_NAME = "access_token"

async def auth_ws(
    websocket: WebSocket, 
    token: str | None = Query(None),
) -> User:
    """Аутентификация WebSocket-подключения. Токен берётся из query (?token=...) или из куки.
    Сессия БД открывается только на время проверки: зависимость держала бы соединение из пула
    всё время жизни сокета

    Исключения:
        WebSocketException: Чужой Origin, нет/невалидный токен, пользователь не найден или отключён
    """
    policy_violation = WebSocketException(code=status.WS_1008_POLICY_VIOLATION)
    
    # Защита от cross-site WebSocket hijacking: браузер сам приложит куку к рукопожатию с чужого сайта.
    # Разрешены источники из ALLOWED_ORIGINS и «тот же хост»: Origin совпадает с Host (или X-Forwarded-Host
    # от nginx). Так сайт работает по любому адресу (IP в локальной сети, домен) без правки списка
    origin = websocket.headers.get("origin")
    if origin and origin not in settings.ALLOWED_ORIGINS:
        origin_host = urlparse(origin).netloc.lower()
        hosts = {
            h.strip().lower()
            for h in (websocket.headers.get("x-forwarded-host", ""), websocket.headers.get("host", ""))
            if h
        }
        if origin_host not in {h.split(",")[0].strip() for h in hosts}:
            raise policy_violation
    
    token = token or websocket.cookies.get(COOKIE_NAME)
    payload = decode_access_token(token) if token else None
    if not payload:
        raise policy_violation
    
    try:
        user_id = uuid.UUID(payload["sub"])
    except (ValueError, KeyError, TypeError):
        raise policy_violation
    
    async with db_helper.session_factory() as session:
        user = await crud_user.read(user_id, session)
    
    if not user or not user.is_active:
        raise policy_violation
    return user

class Auth:
    """Вспомогательный класс для получения пользователя из JWT-токена"""
    COOKIE_NAME = COOKIE_NAME
    
    async def __call__(
        self,
        request: Request,
        session: AsyncSession = Depends(db_helper.get_session)
    ) -> User:
        token = request.cookies.get(self.COOKIE_NAME)
        if not(token): # Токена нет в куках
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Not authenticated"
            )
        payload = decode_access_token(token) # Попытка расшифровать
        
        if not(payload): # При неудачной расшифровке
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token"
            )
            
        try:
            user_id = uuid.UUID(payload["sub"]) # Попытка пользователя из БД 
            user = await crud_user.read(user_id, session)
        except (ValueError, KeyError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token"
            )
            
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
            )

        if not user.is_active: # Пользователь отключен
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User is inactive",
            )
            
        return user
    
auth = Auth()