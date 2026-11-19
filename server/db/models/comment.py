import uuid
import datetime as dt
from .base import BaseWithId
from sqlalchemy import types, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column

class Comment(BaseWithId):
    __tablename__ = "comments"
    
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    
    post_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("posts.id", ondelete="CASCADE"),
        nullable=False,
    )
    
    content: Mapped[str] = mapped_column(
        types.VARCHAR(2048),
        nullable=False
    )
    
    created_at: Mapped[dt.datetime] = mapped_column(
        types.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=func.now()
    )
    
    idx = Index("comment_post_idx", post_id, created_at)