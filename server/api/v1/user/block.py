"""Управление чёрным списком пользователя: блокировка и разблокировка других пользователей,
просмотр своего чёрного списка
"""

from typing import List
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/block", tags=["Blacklist"])

from schemas import BlockPublic
from security.dependencies import auth
from db.db_helper import db_helper
from db.models import User
from services.user_service import user_service
from crud.crud_friendship import crud_friendship
from schemas import FriendshipPublic
from websocket import events

@router.get(
    "/",
    summary="Получить свой черный список",
    responses={401: {"description": "Неавторизован"}}
)
async def view_blacklist(
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> List[BlockPublic]:
    return await user_service.get_blocked_list(current_user, session)



@router.post(
    "/{target_id}",
    summary="Заблокировать пользователя",
    responses={
        400: {"description": "Нельзя заблокировать себя / Уже заблокирован"},
        404: {"description": "Пользователь не найден"}
    }
)
async def block_user(
    target_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> BlockPublic:
    before = await crud_friendship.get_relationship(current_user.id, target_id, session)
    snapshot = FriendshipPublic.model_validate(before) if before else None
    result = await user_service.block_user(current_user, target_id, session)
    if snapshot:
        await events.friendship_updated("removed", snapshot, current_user.id)
    return result
    
    
    
@router.delete(
    "/{target_id}",
    summary="Разблокировать пользователя",
    responses={
        404: {"description": "Пользователь не был заблокирован"}
    }
)
async def unblock_user(
    target_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    return await user_service.unblock_user(current_user, target_id, session)