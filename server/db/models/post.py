import uuid
import datetime as dt
from .base import BaseWithId
from sqlalchemy import types, ForeignKey, Index, func, text
from sqlalchemy.orm import Mapped, mapped_column

class Post(BaseWithId):
    __tablename__ = "posts"
    
    author_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    
    title: Mapped[str] = mapped_column(
        types.VARCHAR(128),
        nullable=False
    )
    
    content: Mapped[str] = mapped_column(
        types.TEXT,
        nullable=False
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
    deleted_at: Mapped[dt.datetime | None] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=True,
    )
    
    # Денормализованная часть, оправдана тем, что делать COUNT(*) при каждом открытии слишком затратно
    comments_count: Mapped[int] = mapped_column(
        types.Integer,
        server_default=text("0")
    )
    likes_count: Mapped[int] = mapped_column(
        types.Integer,
        server_default=text("0")
    )
    
    idx = Index("posts_idx", author_id, created_at)