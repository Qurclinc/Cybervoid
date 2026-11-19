import uuid
import datetime as dt
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import types, ForeignKey, func
from .base import Base

class Block(Base):
    __tablename__ = "blocks"
    
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        primary_key=True
    )
    blocked_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        primary_key=True
    )
    
    created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=func.now()
    )