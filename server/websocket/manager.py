import uuid
from typing import Dict, List
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        # Словарь. Ключом служит ID пользователя, значение — список его открытых сокетов
        self.active_connections: Dict[uuid.UUID, List[WebSocket]] = {}

    def is_online(self, user_id: uuid.UUID) -> bool:
        """Проверяет, есть ли у пользователя хотя бы одно активное WebSocket-подключение"""
        return bool(self.active_connections.get(user_id))

    async def connect(self, websocket: WebSocket, user_id: uuid.UUID):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, websocket: WebSocket, user_id: uuid.UUID):
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            # Чистим память, если юзер закрыл все подключения
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_personal_message(self, message: dict, user_id: uuid.UUID):
        """Отправка JSON конкретному пользователю во все его открытые сокеты.
        Мёртвые сокеты отбрасываются, чтобы ошибка одного не ломала запрос, вызвавший рассылку"""
        # Копия списка, т.к. он меняется при отключении
        for connection in list(self.active_connections.get(user_id, [])):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection, user_id)

    async def broadcast_to_chat(self, message: dict, member_ids: List[uuid.UUID]):
        """Массовая рассылка всем онлайн-участникам чата"""
        for member_id in member_ids:
            await self.send_personal_message(message, member_id)

ws_manager = ConnectionManager()