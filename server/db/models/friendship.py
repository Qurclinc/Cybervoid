import uuid
import datetime as dt
from sqlalchemy import types, ForeignKey, func, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from .base import BaseWithId

class Friendship(BaseWithId):
    __tablename__ = "friendships"
    __table_args__ = (
        UniqueConstraint(
            "requester_id",
            "addressee_id",
            name="uq_friendships_direction",
        ),
        CheckConstraint(
            "requester_id <> addressee_id",
            name="ck_friendship_no_self",
        )
    )
    
    requester_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    addressee_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    
    status: Mapped[int] = mapped_column(
        types.SmallInteger,
        nullable=False
    )
    
    created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=func.now()
    )