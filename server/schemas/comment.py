import datetime as dt
import uuid
from pydantic import BaseModel, ConfigDict, Field

class CommentCreatePublic(BaseModel):
    post_id: uuid.UUID
    content: str = Field(min_length=1, max_length=2048)
    
class CommentCreate(CommentCreatePublic):
    user_id: uuid.UUID
    
class CommentUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=2048)
    
class CommentPublic(CommentCreate):
    id: uuid.UUID
    user_id: uuid.UUID | None = None # None — аккаунт автора удалён
    created_at: dt.datetime
    
    model_config = ConfigDict(from_attributes=True)