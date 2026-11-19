import uuid
import datetime as dt
from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field, field_validator

PostTitle = Annotated[str, Field(min_length=1, max_length=128)]
PostContent = Annotated[str, Field(min_length=1, max_length=10000)]

class PostCreatePublic(BaseModel):
    title: PostTitle
    content: PostContent
    
class PostCreate(PostCreatePublic):
    author_id: uuid.UUID
    
class PostUpdate(BaseModel):
    title: PostTitle | None = None
    content: PostContent | None = None
    
    @field_validator("title", "content")
    @classmethod
    def forbid_explicit_null(cls, value):
        """Поле можно не передавать, но нельзя явно обнулить (в БД оно NOT NULL)"""
        if value is None:
            raise ValueError("Поле не может быть null")
        return value
    
class PostPublic(BaseModel):
    id: uuid.UUID
    author_id: uuid.UUID
    title: str
    content: str
    is_liked: bool = False
    
    likes_count: int
    comments_count: int
    
    created_at: dt.datetime
    updated_at: dt.datetime | None = None
    
    model_config = ConfigDict(from_attributes=True)