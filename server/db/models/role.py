from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import VARCHAR
from .base import Base

class Role(Base):
    __tablename__ = "roles"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(VARCHAR(32))