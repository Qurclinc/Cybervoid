from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import VARCHAR
from .base import Base

class MemberRole(Base):
    __tablename__ = "member_roles"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(VARCHAR(32))