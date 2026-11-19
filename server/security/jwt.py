from typing import Dict, Optional, Any
import datetime as dt
from core.config import settings
from jose import jwt, JWTError

def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[dt.timedelta] = None
) -> str:
    """Создаёт JWT-токен. Важно: в data должен передаваться id (как UUID) пользователя"""
    to_encode = data.copy()
    if expires_delta:
        expire = dt.datetime.now(dt.UTC) + expires_delta
    else:
        expire = dt.datetime.now(dt.UTC) + dt.timedelta(days=settings.JWT_EXPIRATION_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(
        claims=to_encode,
        key=settings.SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    
    return encoded_jwt

def decode_access_token(token: str) -> Dict[str, Any] | None:
    """Расшифровывает JWT-токен и возвращает его"""
    try:
        payload = jwt.decode(
            token=token,
            key=settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
    except JWTError as ex:
        print(str(ex))
        return None
    
    return payload