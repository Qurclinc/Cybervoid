from typing import Tuple
from httpx import AsyncClient
from core.enums import ChatType

async def create_private_chat(client_cxder: AsyncClient, client_m43s7r0: AsyncClient) -> Tuple[str]:
    """Общая функция, гарантирующая созданный личный чат между пользователями Cxder и M43s7r0

    Аргументы:
        client_cxder (AsyncClient): Сессия пользователя Cxder
        client_m43s7r0 (AsyncClient): Сессия пользователя M43s7r0

    Возвращает:
        Tuple[str]: ID созданного личного чата, ID пользователя Cxder, ID пользователя M43s7r0
    """
    # 1. ID самих пользователей
    resp = await client_cxder.get("/api/v1/user/me")
    cxder_id = resp.json()["id"]
    resp = await client_m43s7r0.get("/api/v1/user/me")
    m43s7r0_id = resp.json()["id"]
    
    # 2. Создание личного чата другим пользователем
    chat_resp = await client_cxder.post(
        "/api/v1/chat/create",
        json={
            "type": ChatType.PRIVATE,
            "users": [m43s7r0_id],
        }
    )
    
    assert chat_resp.status_code == 200
    chat_id = chat_resp.json()["id"]
    
    return (chat_id, cxder_id, m43s7r0_id)

async def create_group_chat(
    client_cxder: AsyncClient, client_m43s7r0: AsyncClient, client_william: AsyncClient
) -> Tuple[str]:
    resp = await client_cxder.get("/api/v1/user/me")
    cxder_id = resp.json()["id"]
    resp = await client_m43s7r0.get("/api/v1/user/me")
    m43s7r0_id = resp.json()["id"]
    resp = await client_william.get("/api/v1/user/me")
    william_id = resp.json()["id"]
    
    # 2. Создание чата
    chat_resp = await client_cxder.post(
        "/api/v1/chat/create",
        json={
            "type": ChatType.GROUP,
            "users": [m43s7r0_id],
        }
    )
    
    assert chat_resp.status_code == 200
    chat_id = chat_resp.json()["id"]
    
    # 3. Добавление третьего пользователя
    member_add = await client_cxder.post(
        url="/api/v1/chat/member/",
        json={
            "chat_id": chat_id,
            "user_id": william_id
        }
    )
    
    assert member_add.status_code == 200
    
    return (chat_id, cxder_id, m43s7r0_id, william_id)