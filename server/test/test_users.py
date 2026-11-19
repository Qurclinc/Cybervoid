"""
Блок проверки: 
- Сценарий корректного добавления в друзья:
    - Заявка в друзья;
    - Проверка текущих заявок;
    - Отклонение заявки;
    - Повторная отправка;
    - Приём заявки;
    - Проверка списка друзей;
- Сценарий корректной блокировки:
    - Пользователь 1 блокирует пользователя 2;
    - Проверка чёрного списка пользователя 1;
    - Пользователь 1 разблокирует пользователя 2;
- Сценарий корректного обновления профиля;
- Сценарий корректного удаления профиля;
"""

import pytest
from httpx import AsyncClient
from core.enums import FriendshipStatus

@pytest.mark.anyio
async def test_friends_request(
    base_users,
    client_cxder: AsyncClient,
    client_m43s7r0: AsyncClient,
):
    """Проверка сценария корректного добавления в друзья"""
    # URL'ки для запросов
    friends_url = "../api/v1/user/friends/add"
    # 1. ID самих пользователей
    resp = await client_cxder.get("/api/v1/user/me")
    cxder_id = resp.json()["id"]
    resp = await client_m43s7r0.get("/api/v1/user/me")
    m43s7r0_id = resp.json()["id"]
    
    # 2. Пользователь 1 отправляет запрос в друзья пользователю 2
    resp = await client_cxder.post(
        url=f"{friends_url}/{m43s7r0_id}"
    )
    assert resp.status_code == 200
    
    # 3. Проверка наличия заявки у получателя
    resp = await client_m43s7r0.get("/api/v1/user/friends/requests")
    data = resp.json()["incoming"][0]
    request_id = data["id"]
    assert data["status"] == FriendshipStatus.PENDING
    assert data["requester_id"] == cxder_id
    assert data["addressee_id"] == m43s7r0_id
    
    # 4. Проверка отклонения заявки и повторной проверки её отстуствия
    resp = await client_m43s7r0.post(f"/api/v1/user/friends/remove/{request_id}")
    assert resp.status_code == 200
    resp = await client_m43s7r0.get("/api/v1/user/friends/requests")
    data = resp.json()
    assert data == {"incoming": [], "outgoing": []}
    
    # 5. Повторная заявка в друзья
    resp = await client_cxder.post(
        url=f"{friends_url}/{m43s7r0_id}"
    )
    assert resp.status_code == 200
    
    # 6. Пользователь 2 принимает заявку
    resp = await client_m43s7r0.get("/api/v1/user/friends/requests")
    data = resp.json()["incoming"][0]
    request_id = data["id"]
    resp = await client_m43s7r0.post(f"/api/v1/user/friends/accept/{request_id}")
    assert resp.status_code == 200
    
    # 7. Проверка, что статус заявки изменился у обоих
    resp = await client_m43s7r0.get("/api/v1/user/friends/")
    m43s7r0_data = resp.json()[0]
    resp = await client_cxder.get("/api/v1/user/friends/")
    cxder_data = resp.json()[0]
    assert m43s7r0_data == cxder_data
    assert m43s7r0_data["status"] == FriendshipStatus.ACCEPTED
    
    
@pytest.mark.anyio
async def test_blacklist(
    base_users,
    client_cxder: AsyncClient,
    client_m43s7r0: AsyncClient,
):
    """Проверка сценария корректного занесения в чёрный список"""
    base_url = "/api/v1/user/block"
    # 1. ID самих пользователей
    resp = await client_cxder.get("/api/v1/user/me")
    # cxder_id = resp.json()["id"]
    resp = await client_m43s7r0.get("/api/v1/user/me")
    m43s7r0_id = resp.json()["id"]
    
    # 2. Блокировка пользователя 2 пользователем 1
    resp = await client_cxder.post(f"{base_url}/{m43s7r0_id}")
    assert resp.status_code == 200
    
    # 3. Проверка блок-листа пользователя 1
    resp = await client_cxder.get(base_url)
    assert len(resp.json()) > 0
    
    # 4. Блокировка пользователя 2 пользователем 1
    resp = await client_cxder.delete(f"{base_url}/{m43s7r0_id}")
    assert resp.status_code == 200
    
    # 5. Проверка блок-листа пользователя 1
    resp = await client_cxder.get(base_url + "/")
    assert resp.json() == []
    
    
@pytest.mark.anyio
async def test_profile_update(base_users, client_cxder):
    """Проверка корректного обновления профиля"""
    url = "/api/v1/user/me"
    resp = await client_cxder.put(url, json={
        "display_name": "New Display Name",
        "bio": "Some Bio",
    })
    assert resp.status_code == 200
    
    resp = await client_cxder.get(url)
    data = resp.json()
    
    assert data["bio"] == "Some Bio"
    assert data["display_name"] == "New Display Name"
    
    
@pytest.mark.anyio
async def test_delete_profile(base_users, client: AsyncClient, client_cxder: AsyncClient):
    
    # 1. Для теста лучше создать нового пользователя, чтобы не угробить старого
    email = "aboba@cybervoid.ru"
    pwd = "aboba123"
    resp = await client.post(
        url="/api/v1/user/auth/register",
        json={
            "email": email,
            "username": "Aboba",
            "password": pwd,
            "password2": "aboba123",
            "display_name": "RealAboba"
        }
    )
    assert resp.status_code == 200
    
    resp = await client.post("/api/v1/user/auth/login", json={
        "login": email,
        "password": pwd
    })
    assert resp.status_code == 200
    
    resp = await client.get("/api/v1/user/me")
    assert resp.status_code == 200
    data = resp.json()
    new_user_id = data["id"]
    
    # 2. Проверка, что пользователь создался (со стороны)
    resp = await client_cxder.get(f"/api/v1/user/{new_user_id}")
    assert resp.status_code == 200
    
    # 3. Удаление профиля
    resp = await client.delete("/api/v1/user/me")
    assert resp.status_code == 200
    
    # 4. Проверка что такого пользователя больше нет
    resp = await client_cxder.get(f"/api/v1/user/{new_user_id}")
    assert resp.status_code == 404