from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import VARCHAR
from .base import Base

class ChatType(Base):
    __tablename__ = "chat_types"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(VARCHAR(32))