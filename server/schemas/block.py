import uuid
from pydantic import BaseModel, ConfigDict

class BlockCreate(BaseModel):
    user_id: uuid.UUID
    blocked_user_id: uuid.UUID
    
class BlockPublic(BlockCreate):
    model_config = ConfigDict(from_attributes=True)
    pass