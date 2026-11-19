from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from websocket.manager import ws_manager
from security.dependencies import auth_ws
from db.models import User

router = APIRouter(tags=["WebSockets"])

@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    current_user: User = Depends(auth_ws)
):
    await ws_manager.connect(websocket, current_user.id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        # Сокет убирается при любом завершении
        ws_manager.disconnect(websocket, current_user.id)