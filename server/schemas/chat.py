import datetime as dt
from typing import Annotated, List
import uuid
from pydantic import BaseModel, ConfigDict, Field

from core.enums import ChatType

ChatTitle = Annotated[str, Field(min_length=1, max_length=128)]

class ChatCreatePublic(BaseModel):
    type: ChatType
    users: List[uuid.UUID] = Field(min_length=1, max_length=200)
    title: ChatTitle | None = None

class ChatCreate(BaseModel):
    type: ChatType
    title: str | None = None
    created_by: uuid.UUID
    
    
class ChatPublic(BaseModel):
    id: uuid.UUID
    type: ChatType
    title: str | None = None
    
    model_config = ConfigDict(from_attributes=True)
    
class ChatUpdate(BaseModel):
    title: ChatTitle | None = None