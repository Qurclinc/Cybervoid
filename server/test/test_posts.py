"""
Блок проверки:
- Лента содержит только посты друзей;
- Отметка лайка относится к смотрящему, а не к автору;
- Комментарии: отправка, чтение, счётчик;
- Заблокированный не видит посты и не может их лайкать;
"""

import pytest
from httpx import AsyncClient

POST_URL = "/api/v1/post"

async def make_friends(client_a: AsyncClient, client_b: AsyncClient):
    b_id = (await client_b.get("/api/v1/user/me")).json()["id"]
    await client_a.post(f"/api/v1/user/friends/add/{b_id}")
    request_id = (await client_b.get("/api/v1/user/friends/requests")).json()["incoming"][0]["id"]
    assert (await client_b.post(f"/api/v1/user/friends/accept/{request_id}")).status_code == 200
    

@pytest.mark.anyio
async def test_feed_likes_and_comments(
    base_users, client_cxder: AsyncClient, client_m43s7r0: AsyncClient, client_william: AsyncClient
):
    await make_friends(client_cxder, client_m43s7r0)
    
    resp = await client_cxder.post(f"{POST_URL}/", json={"title": "Hello", "content": "World"})
    assert resp.status_code == 200
    post = resp.json()
    
    # Лента друга содержит пост, лента постороннего — нет
    feed = (await client_m43s7r0.get(f"{POST_URL}/feed")).json()
    assert [p["id"] for p in feed] == [post["id"]]
    assert (await client_william.get(f"{POST_URL}/feed")).json() == []
    
    # Лайк друга не должен отображаться как лайк автора
    assert (await client_m43s7r0.post(f"{POST_URL}/like/{post['id']}")).json() is True
    author_view = (await client_cxder.get(f"{POST_URL}/{post['author_id']}")).json()[0]
    friend_view = (await client_m43s7r0.get(f"{POST_URL}/{post['author_id']}")).json()[0]
    assert author_view["is_liked"] is False
    assert friend_view["is_liked"] is True
    assert friend_view["likes_count"] == 1
    
    # Комментарии
    resp = await client_m43s7r0.post(f"{POST_URL}/comment/", json={"post_id": post["id"], "content": "Nice"})
    assert resp.status_code == 200
    comments = (await client_cxder.get(f"{POST_URL}/comment/{post['id']}")).json()
    assert [c["content"] for c in comments] == ["Nice"]
    assert (await client_cxder.get(f"{POST_URL}/{post['author_id']}")).json()[0]["comments_count"] == 1
    
    # Отрицательный сдвиг — ошибка валидации, а не 500
    assert (await client_cxder.get(f"{POST_URL}/feed", params={"offset": -1})).status_code == 422
    

@pytest.mark.anyio
async def test_blocked_user_cannot_see_or_like(
    base_users, client_cxder: AsyncClient, client_m43s7r0: AsyncClient
):
    m43s7r0_id = (await client_m43s7r0.get("/api/v1/user/me")).json()["id"]
    post = (await client_cxder.post(f"{POST_URL}/", json={"title": "T", "content": "C"})).json()
    await client_cxder.post(f"/api/v1/user/block/{m43s7r0_id}")
    
    assert (await client_m43s7r0.get(f"{POST_URL}/{post['author_id']}")).status_code == 400
    assert (await client_m43s7r0.post(f"{POST_URL}/like/{post['id']}")).status_code == 400
