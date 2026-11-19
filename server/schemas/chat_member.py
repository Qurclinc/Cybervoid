import uuid
from pydantic import BaseModel, ConfigDict
from core.enums import ChatMemberRole

class ChatMemberBase(BaseModel):
    chat_id: uuid.UUID
    user_id: uuid.UUID

class ChatMemberRemove(ChatMemberBase):
    pass

class ChatMemberCreate(ChatMemberBase):
    role: ChatMemberRole
    
class ChatMemberUpdate(BaseModel):
    role: ChatMemberRole
    
class ChatMemberPublic(ChatMemberBase):
    role: ChatMemberRole
    
    model_config = ConfigDict(from_attributes=True)