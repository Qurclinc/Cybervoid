from typing import List
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .crud import CRUD
from db.models import Attachment, Message

class CrudAttachment(CRUD[Attachment]):
    """Класс для операций с вложениями сообщений"""
    
    def __init__(self):
        super().__init__(Attachment)
        
    async def read_taken_keys(
        self,
        storage_keys: List[str],
        session: AsyncSession
    ) -> List[str]:
        """Возвращает те ключи из переданных, которые уже прикреплены к каким-либо сообщениям

        Аргументы:
            storage_keys (List[str]): Проверяемые ключи файлов
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[str]: Занятые ключи
        """
        if not storage_keys:
            return []
        query = select(Attachment.storage_key).where(Attachment.storage_key.in_(storage_keys))
        result = await session.execute(query)
        return list(result.scalars().all())
    
    async def read_chat_keys(
        self,
        chat_id: uuid.UUID,
        session: AsyncSession
    ) -> List[str]:
        """Возвращает ключи всех файлов, прикреплённых к сообщениям чата

        Аргументы:
            chat_id (uuid.UUID): ID чата
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            List[str]: Ключи файлов
        """
        query = (
            select(Attachment.storage_key)
            .join(Message, (Message.id == Attachment.message_id) & (Message.created_at == Attachment.message_created_at))
            .where(Message.chat_id == chat_id)
        )
        result = await session.execute(query)
        return list(result.scalars().all())
    
crud_attachment = CrudAttachment()
