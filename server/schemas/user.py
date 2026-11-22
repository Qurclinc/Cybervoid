import datetime as dt
import uuid
from typing import Annotated
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator, field_validator

from core.config import settings
from core.enums import StatusPrivacy, MessagePrivacy, Role

# Ограничения совпадают с размерами колонок в БД. Символ "@" в имени запрещён, т.к. вход
# возможен и по имени, и по почте — иначе имя одного пользователя могло бы совпасть с почтой другого
Username = Annotated[str, Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.]+$")]
DisplayName = Annotated[str, Field(min_length=3, max_length=64)]
Password = Annotated[str, Field(min_length=8, max_length=128)]

class UserCreate(BaseModel): # Внутренняя схема
    email: str
    username: str
    password_hash: str
    
    display_name: str
    
class UserRegister(BaseModel): # Публичная схема
    email: EmailStr
    username: Username
    password: Password
    password2: Password
    display_name: DisplayName
    
class UserLogin(BaseModel):
    login: str = Field(max_length=320)
    password: str = Field(max_length=128)
    
class UserPublicShort(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: uuid.UUID
    username: str
    display_name: str
    avatar_url: str | None = None
    
    @model_validator(mode="before")
    @classmethod
    def assemble_avatar_url(cls, data):
        key = None
        if isinstance(data, dict):
            key = data.get("avatar_storage_key")
        elif hasattr(data, "avatar_storage_key"):
            key = getattr(data, "avatar_storage_key")
        else:
            return data
            
        data_dict = data if isinstance(data, dict) else data.__dict__.copy()
        if key:
            data_dict["avatar_url"] = settings.media_url(settings.S3_AVATARS_BUCKET, key)
        return data_dict
    
    
class UserPublic(UserPublicShort):
    bio: str | None = None
    role: Role
    is_active: bool = True
    can_message: bool = True
    is_online: bool | None = None
    last_seen_at: dt.datetime | None = None
    privacy_messages: MessagePrivacy | None = None
    privacy_status: StatusPrivacy | None = None
    
class UserUpdate(BaseModel):
    email: EmailStr | None = None
    username: Username | None = None
    display_name: DisplayName | None = None
    bio: str | None = Field(None, max_length=1024)
    privacy_messages: MessagePrivacy | None = None
    privacy_status: StatusPrivacy | None = None
    
    @field_validator("email", "username", "display_name", "privacy_messages", "privacy_status")
    @classmethod
    def forbid_explicit_null(cls, value):
        """Поле можно не передавать, но нельзя явно обнулить (в БД оно NOT NULL). bio обнулять можно"""
        if value is None:
            raise ValueError("Поле не может быть null")
        return value
    
class UserUpdateAvatar(BaseModel):
    avatar_storage_key: str
    
class UserChangeRole(BaseModel):
    role: Role
    
class UserAccountStatus(BaseModel):
    """Для бана или разбана пользователя"""
    is_active: bool