from typing import List
import uuid
import datetime as dt
from sqlalchemy import types, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .base import BaseWithId

class Message(BaseWithId):
    __tablename__ = "messages"
    
    chat_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chats.id", ondelete="CASCADE"),
        nullable=False
    )
    # История переписки сохраняется после удаления аккаунта отправителя ("Удалённый аккаунт")
    sender_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    
    payload: Mapped[str] = mapped_column(
        types.TEXT,
        nullable=False
    )
    
    created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=func.now(),
        primary_key=True
    )
    edited_at: Mapped[dt.datetime | None] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=True,
        onupdate=func.now()
    )
    deleted_at: Mapped[dt.datetime | None] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=True,
    )
    
    # reply_to_id: Mapped[uuid.UUID | None] = mapped_column(
    #     ForeignKey("messages.id", ondelete="SET NULL"),
    #     nullable=True,
    # )
    
    # Вложения удаляются каскадом на уровне БД, ORM не подгружает их ради удаления
    attachments: Mapped[List["Attachment"]] = relationship(
        back_populates="message",
        lazy="raise",
        cascade="all, delete-orphan",
        passive_deletes=True
    )
    
    idx = Index("messages_idx", chat_id, created_at)
    