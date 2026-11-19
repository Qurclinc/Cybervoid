import pytest
from httpx import AsyncClient
from test.utils import create_group_chat, create_private_chat
from core.enums import ChatMemberRole

BASE_MSG_URL = "/api/v1/message"

@pytest.mark.anyio
async def test_send_messages_private_chat(
    base_users, client_cxder, client_m43s7r0
):
    # 1. Создание приватного чата
    chat_id, _, _ = await create_private_chat(client_cxder, client_m43s7r0)
    
    # 2. Отправка сообщения первым пользователем
    resp = await client_cxder.post(f"{BASE_MSG_URL}/", json={
        "chat_id": chat_id,
        "payload": "Hello!"
    })
    assert resp.status_code == 200
    
    # 33. Отправка сообщения вторым пользователем
    resp = await client_m43s7r0.post(f"{BASE_MSG_URL}/", json={
        "chat_id": chat_id,
        "payload": "Hi!!"
    })
    assert resp.status_code == 200
    
    # 3. Проверка, что сообщения отправлены
    resp = await client_m43s7r0.get(f"{BASE_MSG_URL}/{chat_id}")
    data = [entry["payload"] for entry in resp.json()]
    assert resp.status_code == 200
    assert data == ["Hi!!", "Hello!"]
    

@pytest.mark.anyio
async def test_send_message_group_chat(
    base_users, client_cxder, client_m43s7r0, client_william
):
    chat_id, *_ = await create_group_chat(client_cxder, client_m43s7r0, client_william)
    
    for client, text in ((client_cxder, "1"), (client_m43s7r0, "2"), (client_william, "3")):
        resp = await client.post(f"{BASE_MSG_URL}/", json={"chat_id": chat_id, "payload": text})
        assert resp.status_code == 200
        assert resp.json()["attachments"] == []
    
    resp = await client_william.get(f"{BASE_MSG_URL}/{chat_id}")
    assert [m["payload"] for m in resp.json()] == ["3", "2", "1"]
    
    
@pytest.mark.anyio
async def test_empty_message_rejected(base_users, client_cxder, client_m43s7r0):
    chat_id, _, _ = await create_private_chat(client_cxder, client_m43s7r0)
    resp = await client_cxder.post(f"{BASE_MSG_URL}/", json={"chat_id": chat_id, "payload": "   "})
    assert resp.status_code == 422
    

@pytest.mark.anyio
async def test_edit_and_delete_message(base_users, client_cxder, client_m43s7r0):
    chat_id, _, _ = await create_private_chat(client_cxder, client_m43s7r0)
    msg = (await client_cxder.post(f"{BASE_MSG_URL}/", json={"chat_id": chat_id, "payload": "typo"})).json()
    access = {"message_id": msg["id"], "message_created_at": msg["created_at"]}
    
    # Чужое сообщение редактировать нельзя
    resp = await client_m43s7r0.put(f"{BASE_MSG_URL}/", params=access, json={"payload": "hacked"})
    assert resp.status_code == 403
    
    resp = await client_cxder.put(f"{BASE_MSG_URL}/", params=access, json={"payload": "fixed"})
    assert resp.status_code == 200
    assert resp.json()["payload"] == "fixed"
    assert resp.json()["edited_at"] is not None
    
    resp = await client_cxder.delete(f"{BASE_MSG_URL}/", params=access)
    assert resp.status_code == 200
    assert resp.json() is True
    
    resp = await client_cxder.get(f"{BASE_MSG_URL}/{chat_id}")
    assert resp.json() == []
    

@pytest.mark.anyio
async def test_foreign_attachment_rejected(base_users, client_cxder, client_m43s7r0):
    """Нельзя прикрепить файл, загруженный не тобой (ключ без твоего префикса)"""
    chat_id, _, m43s7r0_id = await create_private_chat(client_cxder, client_m43s7r0)
    resp = await client_cxder.post(f"{BASE_MSG_URL}/", json={
        "chat_id": chat_id,
        "payload": "",
        "attachments": [{
            "storage_key": f"{m43s7r0_id.replace('-', '')}/someone-elses-file.png",
            "original_name": "x.png",
            "mime_type": "image/png",
            "size_bytes": 1
        }]
    })
    assert resp.status_code == 400
    

@pytest.mark.anyio
async def test_blocked_sender_in_private_chat(base_users, client_cxder, client_m43s7r0):
    chat_id, cxder_id, _ = await create_private_chat(client_cxder, client_m43s7r0)
    assert (await client_m43s7r0.post(f"/api/v1/user/block/{cxder_id}")).status_code == 200
    
    resp = await client_cxder.post(f"{BASE_MSG_URL}/", json={"chat_id": chat_id, "payload": "hi"})
    assert resp.status_code == 400
    

@pytest.mark.anyio
async def test_history_survives_account_deletion(base_users, client_cxder, client_m43s7r0):
    """Удаление аккаунта не блокируется его сообщениями, а переписка у собеседника остаётся"""
    chat_id, _, _ = await create_private_chat(client_cxder, client_m43s7r0)
    await client_m43s7r0.post(f"{BASE_MSG_URL}/", json={"chat_id": chat_id, "payload": "bye"})
    
    resp = await client_m43s7r0.delete("/api/v1/user/me")
    assert resp.status_code == 200
    assert resp.json() is True
    
    resp = await client_cxder.get(f"{BASE_MSG_URL}/{chat_id}")
    assert resp.status_code == 200
    assert resp.json()[0]["payload"] == "bye"
    assert resp.json()[0]["sender_id"] is None
    

@pytest.mark.anyio
async def test_group_owner_deletion_transfers_ownership(
    base_users, client_cxder, client_m43s7r0, client_william
):
    chat_id, *_ = await create_group_chat(client_cxder, client_m43s7r0, client_william)
    await client_cxder.post(f"{BASE_MSG_URL}/", json={"chat_id": chat_id, "payload": "I made this"})
    
    assert (await client_cxder.delete("/api/v1/user/me")).status_code == 200
    
    members = (await client_m43s7r0.get(f"/api/v1/chat/member/{chat_id}")).json()
    assert len(members) == 2
    assert any(m["role"] == ChatMemberRole.OWNER for m in members)