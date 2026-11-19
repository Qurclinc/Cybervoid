"""Realtime-события, кроме сообщений: дружба, чаты и участники, посты.

Формат кадра везде один: {"type": <EVENT>, "data": {...}}. Получатели — онлайн-пользователи,
которых событие касается (включая автора действия: у него может быть открыто несколько вкладок).
Ошибки рассылки не должны ломать HTTP-запрос, поэтому всё обёрнуто в try/except.
"""
import uuid
from typing import Iterable

from sqlalchemy.ext.asyncio import AsyncSession

from crud.crud_chat_member import crud_chat_member
from crud.crud_friendship import crud_friendship
from schemas import ChatPublic, FriendshipPublic
from websocket.manager import ws_manager


async def notify(user_ids: Iterable[uuid.UUID], event: str, data: dict) -> None:
    """Отправить событие каждому пользователю (без дублей)"""
    try:
        for user_id in dict.fromkeys(user_ids):
            await ws_manager.send_personal_message({"type": event, "data": data}, user_id)
    except Exception:
        pass


async def chat_member_ids(chat_id: uuid.UUID, session: AsyncSession) -> list[uuid.UUID]:
    """ID участников чата (пустой список, если чата уже нет)"""
    try:
        return [m.user_id for m in await crud_chat_member.read_chat_members(chat_id, session)]
    except Exception:
        return []


async def friend_ids(user_id: uuid.UUID, session: AsyncSession) -> list[uuid.UUID]:
    """ID друзей пользователя"""
    friendships = await crud_friendship.read_user_friends(user_id, session)
    return [f.addressee_id if f.requester_id == user_id else f.requester_id for f in friendships]


### Друзья

async def friendship_updated(action: str, friendship, actor_id: uuid.UUID) -> None:
    """FRIENDSHIP_UPDATED обеим сторонам. action: request | accepted | removed"""
    data = FriendshipPublic.model_validate(friendship).model_dump(mode="json")
    await notify(
        [friendship.requester_id, friendship.addressee_id],
        "FRIENDSHIP_UPDATED",
        {"action": action, "friendship": data, "actor_id": str(actor_id)},
    )


### Чаты

def _chat_json(chat) -> dict:
    return ChatPublic.model_validate(chat, from_attributes=True).model_dump(mode="json")


async def chat_created(chat, actor_id: uuid.UUID, session: AsyncSession) -> None:
    """CHAT_CREATED всем участникам нового чата («вас пригласили в чат»)"""
    await notify(await chat_member_ids(chat.id, session), "CHAT_CREATED", {"chat": _chat_json(chat), "actor_id": str(actor_id)})


async def chat_updated(chat, session: AsyncSession) -> None:
    """CHAT_UPDATED участникам (переименование)"""
    await notify(await chat_member_ids(chat.id, session), "CHAT_UPDATED", {"chat": _chat_json(chat)})


async def chat_removed(chat_id: uuid.UUID, user_ids: Iterable[uuid.UUID], actor_id: uuid.UUID, reason: str) -> None:
    """CHAT_REMOVED тем, кто больше не видит чат. reason: deleted | kicked | left"""
    await notify(user_ids, "CHAT_REMOVED", {"chat_id": str(chat_id), "actor_id": str(actor_id), "reason": reason})


async def members_updated(chat_id: uuid.UUID, session: AsyncSession, extra: dict | None = None) -> None:
    """CHAT_MEMBERS_UPDATED участникам: состав или роли изменились, список нужно перечитать"""
    await notify(await chat_member_ids(chat_id, session), "CHAT_MEMBERS_UPDATED", {"chat_id": str(chat_id), **(extra or {})})


async def chat_invited(chat, user_id: uuid.UUID, actor_id: uuid.UUID) -> None:
    """CHAT_CREATED добавленному участнику. Чат появляется у него в списке"""
    await notify([user_id], "CHAT_CREATED", {"chat": _chat_json(chat), "actor_id": str(actor_id)})


### Посты

async def post_created(post_id: uuid.UUID, author_id: uuid.UUID, session: AsyncSession) -> None:
    """POST_CREATED друзьям автора — лента предлагает подгрузить новое"""
    try:
        ids = await friend_ids(author_id, session)
    except Exception:
        return
    await notify(ids, "POST_CREATED", {"post_id": str(post_id), "author_id": str(author_id)})
