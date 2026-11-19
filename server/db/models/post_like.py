import uuid
from .base import Base
from sqlalchemy import ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

class PostLike(Base):
    __tablename__ = "post_likes"
    
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
        nullable=False,
    )
    post_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("posts.id", ondelete="CASCADE"),
        primary_key=True,
        nullable=False,
    )
    
    
    # idx = Index("like_idx", user_id, post_id)