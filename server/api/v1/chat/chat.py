"""Основные взаимодействия с самими чатами
"""

import uuid
from typing import List
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession

from db.db_helper import db_helper
from db.models import User, Chat
from schemas import ChatPublic, ChatCreatePublic, ChatUpdate
from services.chat_service import chat_service
from security.dependencies import auth
from websocket import events

router = APIRouter(tags=["Chat"])


@router.get(
    "/",
    summary="Получить список всех чатов пользователя",
    responses={
        401: {"description": "Неавторизованный доступ"}
    },
)
async def get_chats_list(
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> List[ChatPublic]:
    return await chat_service.get_user_chats(current_user, session)



@router.post(
    "/create",
    summary="Создать новый чат",
    description="Поддерживает создание как групповых чатов, так и личных сообщений (PRIVATE). Для PRIVATE требуется ровно один пользователь в списке.",
    responses={
        400: {"description": "Чат уже существует, либо некорректные данные"},
        404: {"description": "Участник для приватного чата не найден"},
        401: {"description": "Неавторизованный доступ"}
    }
)
async def create_chat(
    chat_create: ChatCreatePublic,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> ChatPublic:
    chat = await chat_service.create_chat(current_user, chat_create, session)
    await events.chat_created(chat, current_user.id, session)
    return chat



@router.get(
    "/{chat_id}",
    summary="Получить информацию о чате",
    responses={
        403: {"description": "Пользователь не состоит в чате"},
        404: {"description": "Чат не найден"},
        401: {"description": "Неавторизованный доступ"}
    }
)
async def get_chat(
    chat_id: uuid.UUID,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> ChatPublic:
    chat, _ = await chat_service.get_chat(current_user, chat_id, session)
    return chat



@router.put(
    "/{chat_id}",
    summary="Обновить информацию о чате",
    responses={
        400: {"description": "Невозможно изменить личный чат"},
        403: {"description": "Недостаточно прав (нужен ADMIN/OWNER) или вы не в чате"},
        404: {"description": "Чат не найден"}
    }
)
async def update_chat(
    chat_id: uuid.UUID,
    chat_update: ChatUpdate,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> ChatPublic:
    chat = await chat_service.update_chat(current_user, chat_id, chat_update, session)
    await events.chat_updated(chat, session)
    return chat



@router.delete(
    "/{chat_id}",
    summary="Удалить чат",
    responses={
        403: {"description": "Недостаточно прав (только OWNER) или вы не в чате"},
        404: {"description": "Чат не найден"}
    }
)
async def delete_chat(
    chat_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    member_ids = await events.chat_member_ids(chat_id, session)
    result = await chat_service.delete_chat(current_user, chat_id, session, background_tasks)
    await events.chat_removed(chat_id, member_ids, current_user.id, "deleted")
    return result