import pytest
from test.utils import create_group_chat, create_private_chat

@pytest.mark.anyio
async def test_private_chat_creation(base_users, client_cxder, client_m43s7r0):
    chat_id, cxder_id, m43s7r0_id = await create_private_chat(client_cxder, client_m43s7r0)
    # 3. Проверка что оба пользователя оказались в чате
    cxder_chat_list = await client_cxder.get("/api/v1/chat/")
    assert chat_id in [entry["id"] for entry in cxder_chat_list.json()]
    m43s7r0_chat_list = await client_m43s7r0.get("/api/v1/chat/")
    assert chat_id in [entry["id"] for entry in m43s7r0_chat_list.json()]
    
    # 4. Проверка информации о составе чата
    members_resp = await client_cxder.get(f"/api/v1/chat/member/{chat_id}")
    user_ids = [entry["user_id"] for entry in members_resp.json()]
    assert members_resp.status_code == 200
    assert all(user_id in user_ids for user_id in (m43s7r0_id, cxder_id))
    

@pytest.mark.anyio
async def test_group_chat_creation(
    base_users, client_cxder, client_m43s7r0, client_william
):
    chat_id, cxder_id, m43s7r0_id, william_id = await create_group_chat(client_cxder, client_m43s7r0, client_william)
    
    # 4. Проверка что все добавлены
    chat_members = await client_cxder.get(f"/api/v1/chat/member/{chat_id}")
    members = [user["user_id"] for user in chat_members.json()]
    assert all(id in members for id in (m43s7r0_id, cxder_id, william_id))