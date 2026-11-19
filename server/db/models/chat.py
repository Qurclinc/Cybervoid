import uuid
import datetime as dt
from sqlalchemy import types, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column
from .base import BaseWithId

class Chat(BaseWithId):
    __tablename__ = "chats"
    
    type: Mapped[int] = mapped_column(
        ForeignKey("chat_types.id", ondelete="RESTRICT"),
        nullable=False
    )
    title: Mapped[str | None] = mapped_column(
        types.VARCHAR(128),
        nullable=True
    )
    
    # Права в чате определяются ролями участников, создатель — лишь историческая справка
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    
    created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=func.now()
    )
    updated_at: Mapped[dt.datetime | None] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=True,
        onupdate=func.now()
    )