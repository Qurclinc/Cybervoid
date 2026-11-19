import uuid
from uuid6 import uuid7
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import types

class Base(DeclarativeBase):
    __abstract__ = True
    
class BaseWithId(Base):
    __abstract__ = True
    
    id: Mapped[uuid.UUID] = mapped_column(
        types.Uuid,
        primary_key=True,
        default=uuid7
    )