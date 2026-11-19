import datetime as dt
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import types, func, UniqueConstraint, ForeignKey
from .base import BaseWithId
from core.enums import Role, StatusPrivacy

class User(BaseWithId):
    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint(
            "email",
            name="uq_users_email",
        ),
        UniqueConstraint(
            "username",
            name="uq_users_username",
        ),
    )
    
    email: Mapped[str] = mapped_column(
        types.VARCHAR(320),
        nullable=False
    )
    username: Mapped[str] = mapped_column(
        types.VARCHAR(32),
        nullable=False
    )
    password_hash: Mapped[str] = mapped_column(
        types.TEXT,
        nullable=False
    )
    
    
    display_name: Mapped[str] = mapped_column(
        types.VARCHAR(64),
        nullable=False
    )
    bio: Mapped[str | None] = mapped_column(
        types.TEXT,
        nullable=True,
    )
    avatar_storage_key: Mapped[str | None] = mapped_column(
        types.TEXT,
        nullable=True
    )
    
    
    is_verified: Mapped[bool] = mapped_column(
        types.Boolean,
        nullable=False,
        default=False
    )
    is_active: Mapped[bool] = mapped_column(
        types.Boolean,
        nullable=False,
        default=True
    )
    
    privacy_messages: Mapped[int] = mapped_column(
        ForeignKey("privacy_statuses.id", ondelete="RESTRICT"),
        default=StatusPrivacy.EVERYONE
    )
    privacy_status: Mapped[int] = mapped_column(
        ForeignKey("privacy_statuses.id", ondelete="RESTRICT"),
        default=StatusPrivacy.EVERYONE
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
    last_seen_at: Mapped[dt.datetime | None] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=True
    )
    
    role: Mapped[int] = mapped_column(
        ForeignKey("roles.id", ondelete="RESTRICT"),
        default=Role.USER
    )