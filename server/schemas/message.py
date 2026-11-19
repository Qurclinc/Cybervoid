import uuid
from typing import List
import datetime as dt
from pydantic import BaseModel, ConfigDict, Field, model_validator
from .attachments import AttachmentCreate, AttachmentPublic

MAX_ATTACHMENTS = 10

class MessageCreatePublic(BaseModel):
    chat_id: uuid.UUID
    payload: str = Field("", max_length=4096)
    attachments: List[AttachmentCreate] = Field([], max_length=MAX_ATTACHMENTS)
    
    @model_validator(mode="after")
    def not_empty(self):
        """Сообщение должно содержать текст или хотя бы одно вложение"""
        if not self.payload.strip() and not self.attachments:
            raise ValueError("Сообщение не может быть пустым")
        return self
    
class MessageCreate(BaseModel): # Внутренняя схема, вложения передаются отдельно
    chat_id: uuid.UUID
    payload: str
    sender_id: uuid.UUID
    
    # reply_to_id: uuid.UUID | None = None
    
class MessageUpdate(BaseModel):
    payload: str = Field(min_length=1, max_length=4096)
    
class MessagePublic(BaseModel):
    id: uuid.UUID
    chat_id: uuid.UUID
    sender_id: uuid.UUID | None = None # None означает что аккаунт отправителя удалён
    payload: str
    
    created_at: dt.datetime
    edited_at: dt.datetime | None = None
    deleted_at: dt.datetime | None = None
    
    attachments: List[AttachmentPublic] = []
    
    model_config = ConfigDict(from_attributes=True)
    # reply_to_id: uuid.UUID | None = None
    
class MessagePagination(BaseModel):
    cursor_id: uuid.UUID | None = None
    cursor_created_at: dt.datetime | None = None
    
class MessageAccess(BaseModel):
    message_id: uuid.UUID
    message_created_at: dt.datetime