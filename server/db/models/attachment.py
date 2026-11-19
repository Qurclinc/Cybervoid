import uuid
import datetime as dt
from .base import BaseWithId
from sqlalchemy import types, ForeignKey, func, Index, ForeignKeyConstraint, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

class Attachment(BaseWithId):
    __tablename__ = "attachments"
    __table_args__ = (
        ForeignKeyConstraint(
            ["message_id", "message_created_at"],
            ["messages.id", "messages.created_at"],
            ondelete="CASCADE",
        ),
        Index("ix_attachments_message_id", "message_id"),
        UniqueConstraint("storage_key", name="uq_attachments_storage_key"),
    )
    
    
    message_id: Mapped[uuid.UUID] = mapped_column(
        types.UUID,
        nullable=False,
    )

    message_created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
    )
    
    # Вложения остаются в переписке и после удаления аккаунта загрузившего
    uploader_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    
    storage_key: Mapped[str] = mapped_column(
        types.TEXT,
        nullable=False
    )
    
    original_name: Mapped[str] = mapped_column(
        types.TEXT,
        nullable=False
    )
    mime_type: Mapped[str] = mapped_column(
        types.VARCHAR(255),
        nullable=False
    )
    size_bytes: Mapped[int] = mapped_column(
        types.BigInteger,
        nullable=False
    )
    
    created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    
    message: Mapped["Message"] = relationship(
        back_populates="attachments"
    )