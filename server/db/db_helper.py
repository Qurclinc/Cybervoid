from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession, create_async_engine
from core.config import settings

class DatabaseHelper():
    """Вспомогательный класс для доступа к базе данных"""
    def __init__(self):
        self.engine = create_async_engine(
            url=settings.DB_URI
        )
        self.session_factory = async_sessionmaker(
            bind=self.engine,
            autoflush=False,
            expire_on_commit=False
        )
        
    async def get_session(self) -> AsyncGenerator[AsyncSession, None]:
        async with self.session_factory() as session:
            yield session
            
db_helper = DatabaseHelper()