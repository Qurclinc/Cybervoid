import uuid
from pydantic import BaseModel, ConfigDict, Field, model_validator

from core.config import settings

class AttachmentCreate(BaseModel):
    """mime_type и size_bytes при отправке сообщения сверяются с хранилищем, клиенту не доверяем"""
    storage_key: str = Field(max_length=255)
    original_name: str = Field(max_length=255)
    mime_type: str = Field(max_length=255)
    size_bytes: int = Field(ge=0)
    
class AttachmentPublic(AttachmentCreate):
    id: uuid.UUID
    
    url: str | None = None
    model_config = ConfigDict(from_attributes=True)
    
    @model_validator(mode="before")
    @classmethod
    def assemble_attachment_url(cls, data):
        key = None
        if isinstance(data, dict):
            key = data.get("storage_key")
        elif hasattr(data, "storage_key"):
            key = getattr(data, "storage_key")
        else:
            return data
        
        data_dict = data if isinstance(data, dict) else data.__dict__.copy()
        if key:
            data_dict["url"] = settings.media_url(settings.S3_ATTACHMENTS_BUCKET, key)
        return data_dict