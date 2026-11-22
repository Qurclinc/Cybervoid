import datetime as dt
import uuid
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy import update
from websocket.manager import ws_manager
from security.dependencies import auth_ws
from db import db_helper
from db.models import User

router = APIRouter(tags=["WebSockets"])


async def _touch_last_seen(user_id: uuid.UUID) -> None:
    """Обновляет время последней активности пользователя короткой сессией БД"""
    async with db_helper.session_factory() as session:
        await session.execute(
            update(User)
            .where(User.id == user_id)
            .values(last_seen_at=dt.datetime.now(dt.timezone.utc))
        )
        await session.commit()


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    current_user: User = Depends(auth_ws)
):
    await ws_manager.connect(websocket, current_user.id)
    await _touch_last_seen(current_user.id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        # Сокет убирается при любом завершении
        ws_manager.disconnect(websocket, current_user.id)
        if not ws_manager.is_online(current_user.id):
            await _touch_last_seen(current_user.id)