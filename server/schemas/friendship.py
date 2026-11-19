import uuid
from typing import List
from pydantic import BaseModel, ConfigDict

from core.enums import FriendshipStatus

class FriendshipCreate(BaseModel):
    requester_id: uuid.UUID
    addressee_id: uuid.UUID
    status: FriendshipStatus
    
class FriendshipUpdate(BaseModel):
    status: FriendshipStatus
    
class FriendshipPublic(FriendshipCreate):
    id: uuid.UUID
    
    model_config = ConfigDict(from_attributes=True)
    
class FriendRequestsPublic(BaseModel):
    """Заявки в друзья, ожидающие ответа"""
    incoming: List[FriendshipPublic] # Отправленные пользователю
    outgoing: List[FriendshipPublic] # Отправленные пользователем