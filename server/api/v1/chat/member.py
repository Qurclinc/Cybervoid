"""Управление пользователями чата
"""
from typing import List
import uuid
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import User
from schemas import (
    ChatMemberPublic, ChatMemberCreate, ChatMemberRemove, ChatMemberUpdate,
    ChatMemberBase
)
from core.enums import ChatMemberRole
from db.db_helper import db_helper
from security.dependencies import auth
from services.chat_service import chat_service
from crud.crud_chat import crud_chat
from websocket import events

router = APIRouter(prefix="/member", tags=["Member"])

@router.get(
    "/{chat_id}",
    summary="Получить список участников чата",
    responses={
        403: {"description": "Вы не состоите в чате"},
        404: {"description": "Чат не найден"}
    }
)
async def get_chat_members(
    chat_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> List[ChatMemberPublic]:
    return await chat_service.get_members(current_user, chat_id, session)



@router.post(
    "/",
    summary="Добавить участника в чат",
    responses={
        400: {"description": "Пользователь уже в чате / Нельзя добавить в личный чат"},
        403: {"description": "Недостаточно прав"},
        404: {"description": "Чат или пользователь не найден"}
    }
)
async def add_member(
    chat_member: ChatMemberBase,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> ChatMemberPublic:
    
    chat_member_create = ChatMemberCreate(
        **chat_member.model_dump(),
        role=ChatMemberRole.USER
    )
    result = await chat_service.add_member(current_user, chat_member_create, session)
    chat = await crud_chat.read(chat_member.chat_id, session)
    if chat:
        await events.chat_invited(chat, chat_member.user_id, current_user.id)
    await events.members_updated(chat_member.chat_id, session)
    return result



@router.put(
    "/",
    summary="Изменить роль участника чата",
    responses={
        400: {"description": "Операция недоступна для приватных чатов"},
        403: {"description": "Недостаточно прав"},
        404: {"description": "Участник или чат не найден"}
    }
)
async def change_member_role(
    chat_member: ChatMemberBase,
    role_update: ChatMemberUpdate,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> ChatMemberPublic:
    
    user_id = chat_member.user_id
    chat_id = chat_member.chat_id
    result = await chat_service.change_member_role(current_user, user_id, chat_id, role_update, session)
    await events.members_updated(chat_id, session, {"user_id": str(user_id), "role": int(role_update.role), "actor_id": str(current_user.id)})
    return result



@router.delete(
    "/",
    summary="Исключить участника из чата",
    responses={
        400: {"description": "Нельзя исключить самого себя / Нельзя трогать личный чат"},
        403: {"description": "Недостаточно прав"},
        404: {"description": "Участник не найден в чате"}
    }
)
async def remove_member(
    chat_member: ChatMemberRemove,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    result = await chat_service.remove_member(current_user, chat_member, session)
    await events.chat_removed(chat_member.chat_id, [chat_member.user_id], current_user.id, "kicked")
    await events.members_updated(chat_member.chat_id, session)
    return result



@router.post(
    "/{chat_id}",
    summary="Покинуть чат",
    description="Если чат покидает последний участник — он удаляется. Если создатель — права передаются случайному участнику.",
    responses={
        400: {"description": "Нельзя покинуть приватный чат"},
        403: {"description": "Вы не состоите в чате"},
        404: {"description": "Чат не найден"}
    }
)
async def leave_chat(
    chat_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    result = await chat_service.leave_chat(current_user, chat_id, session, background_tasks)
    await events.chat_removed(chat_id, [current_user.id], current_user.id, "left")
    await events.members_updated(chat_id, session)
    return result