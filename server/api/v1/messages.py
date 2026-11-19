from typing import List
import uuid
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession

from schemas import (
    MessageCreatePublic, MessagePagination, MessageUpdate, MessagePublic, MessageAccess
)
from core.exceptions import MessageNotFound
from db.models import User
from db.db_helper import db_helper
from crud.crud_chat_member import crud_chat_member
from crud.crud_message import crud_messages
from security.dependencies import auth
from services.message_service import message_service
from websocket.manager import ws_manager

router = APIRouter(prefix="/message", tags=["Message"])

@router.get(
    "/{chat_id}",
    summary="Получить историю сообщений чата",
    description="Поддерживает курсорную пагинацию. Параметры курсора передаются в query-строке (?cursor_id=...&cursor_created_at=...).",
    responses={
        403: {"description": "Вы не состоите в этом чате"},
        404: {"description": "Чат не найден"}
    }
)
async def read_messages(
    chat_id: uuid.UUID,
    pagination: MessagePagination = Depends(),
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> List[MessagePublic]:
    return await message_service.get_messages(
        requester=current_user,
        chat_id=chat_id,
        session=session,
        cursor_id=pagination.cursor_id,
        cursor_created_at=pagination.cursor_created_at
    )
    
    
    
@router.post(
    "/",
    summary="Отправить сообщение",
    description="Пытается отправить сообщение оптимизированным запросом. Если чат личный, проверяет черный список.",
    responses={
        400: {"description": "Отправитель заблокирован (UserIsBlocked) или некорректное вложение (InvalidAttachment)"},
        403: {"description": "Вы не состоите в чате"},
        404: {"description": "Чат не найден"}
    }
)
async def send_message(
    message_create: MessageCreatePublic,
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> MessagePublic:
    
    
    message = await message_service.create_message(
        current_user, message_create, session
    )
    
    if message:
        chat_members = await crud_chat_member.read_chat_members(message.chat_id, session)
        member_ids = [m.user_id for m in chat_members]
        
        msg_json = MessagePublic.model_validate(message).model_dump(mode="json")
        
        # Пуш в сокеты
        await ws_manager.broadcast_to_chat(
            message={"type": "NEW_MESSAGE", "data": msg_json},
            member_ids=member_ids
        )
    return message
    
    
@router.put(
    "/",
    summary="Редактировать сообщение",
    description="Изменять можно только свои сообщения. Идентификаторы передаются в query (?message_id=...&message_created_at=...), новые данные — в body.",
    responses={
        403: {"description": "Недостаточно прав (редактирование чужого сообщения)"},
        404: {"description": "Сообщение не найдено"}
    }
)
async def edit_message(
    message_data: MessageUpdate,
    message_access: MessageAccess = Depends(),
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> MessagePublic:
    message = await message_service.update_message(
        current_user,
        message_access.message_id,
        message_access.message_created_at,
        message_data,
        session
    )
    
    if message:
        chat_members = await crud_chat_member.read_chat_members(message.chat_id, session)
        member_ids = [m.user_id for m in chat_members]
        
        msg_json = MessagePublic.model_validate(message).model_dump(mode="json")
        
        # Пуш в сокеты
        await ws_manager.broadcast_to_chat(
            message={"type": "EDIT_MESSAGE", "data": msg_json},
            member_ids=member_ids
        )
    return message
    
@router.delete(
    "/",
    summary="Удалить сообщение",
    description="Удалить сообщение может его автор, либо администратор/владелец чата.",
    responses={
        403: {"description": "Недостаточно прав для удаления"},
        404: {"description": "Сообщение не найдено"}
    }
)
async def delete_message(
    background_tasks: BackgroundTasks,
    message_access: MessageAccess = Depends(),
    current_user: User = Depends(auth),
    session: AsyncSession = Depends(db_helper.get_session)
) -> bool:
    
    message_to_delete = await crud_messages.read(
        message_access.message_id, 
        message_access.message_created_at, 
        session
    )
    
    if not message_to_delete:
        raise MessageNotFound()
    
    chat_id = message_to_delete.chat_id

    # Удаление через сервис, т.к. он сам всё хорошо сделает
    is_deleted = await message_service.delete_message(
        current_user, 
        message_access.message_id,
        message_access.message_created_at,
        background_tasks,
        session
    )
    
    if is_deleted:
        # Рассылка ивента
        chat_members = await crud_chat_member.read_chat_members(chat_id, session)
        member_ids = [m.user_id for m in chat_members]
        
        await ws_manager.broadcast_to_chat(
            message={
                "type": "DELETE_MESSAGE", 
                "data": {
                    "message_id": str(message_access.message_id),
                    "chat_id": str(chat_id)
                }
            },
            member_ids=member_ids
        )
        
    return is_deleted