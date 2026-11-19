import uuid
from sqlalchemy import types, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from .base import Base


class ChatMember(Base):
    __tablename__ = "chat_members"
    
    chat_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chats.id", ondelete="CASCADE"),
        primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True
    )
    
    role: Mapped[int] = mapped_column(
        ForeignKey("member_roles.id", ondelete="RESTRICT"),
        nullable=False
    )