"""Управление списком друзей пользователя: отправка и обработка заявок, просмотр списка
"""

from typing import List
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import (
    SelfFriendshipRequest, FriendshipRequestSent, AppException, InvalidFriendshipRequest
)
from schemas import FriendshipPublic, FriendRequestsPublic
from db.db_helper import db_helper
from db.models import User
from services.user_service import user_service
from security.dependencies import auth
from crud.crud_friendship import crud_friendship
from core.enums import FriendshipStatus
from websocket import events


router = APIRouter(prefix="/friends", tags=["Friends"])

@router.get(
    "/",
    summary="Получить список друзей"
)
async def get_friends_list(
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> List[FriendshipPublic]:
    return await user_service.get_friends(current_user, session)



@router.get(
    "/requests",
    summary="Получить входящие и исходящие заявки в друзья"
)
async def get_friend_requests(
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> FriendRequestsPublic:
    return await user_service.get_friend_requests(current_user, session)



@router.post(
    "/add/{target_id}",
    summary="Отправить запрос в друзья",
    responses={
        400: {"description": "Нельзя отправить себе / Запрос уже отправлен / Уже друзья / Блокировка"},
        404: {"description": "Пользователь не найден"}
    }
)
async def add_friend(
    target_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> FriendshipPublic:
    friendship = await user_service.send_friend_request(
        current_user,
        target_id,
        session
    )
    # Встречная заявка принимается сразу — тогда это «accepted»
    action = "accepted" if friendship.status == FriendshipStatus.ACCEPTED else "request"
    await events.friendship_updated(action, friendship, current_user.id)
    return friendship



@router.post(
    "/accept/{friendship_request_id}",
    summary="Принять заявку в друзья",
    responses={
        400: {"description": "Заявка не найдена или уже обработана"}
    }
)
async def accept_request(
    friendship_request_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> FriendshipPublic:
    friendship = await user_service.accept_friend_request(
        current_user,
        friendship_request_id,
        session
    )
    await events.friendship_updated("accepted", friendship, current_user.id)
    return friendship



@router.post(
    "/remove/{friendship_id}",
    summary="Удалить из друзей / Отменить заявку",
    responses={
        400: {"description": "Запись дружбы не найдена"}
    }
)
async def remove_friendship(
    friendship_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    # Запись читается до удаления, чтобы знать вторую сторону
    before = await crud_friendship.read(friendship_id, session)
    snapshot = FriendshipPublic.model_validate(before) if before else None
    result = await user_service.remove_friendship(current_user, friendship_id, session)
    if snapshot:
        await events.friendship_updated("removed", snapshot, current_user.id)
    return result