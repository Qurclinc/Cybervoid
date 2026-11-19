import uuid
from typing import Generic, TypeVar

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import exc, select
from pydantic import BaseModel

from db.models import BaseWithId

# Тип данных для обобщения
T = TypeVar("T", bound=BaseWithId)

class CRUD(Generic[T]):
    """Обобщённый класс CRUD, реализующий однотипные примитивные операции"""
    def __init__(self, model: type[T]):
        """Конструктор класса

        Аргументы:
            model (type[T]): Класс-модель SQLAlchemy
        """
        self.model = model
        
    async def create(
        self,
        object_create: BaseModel,
        session: AsyncSession
    ) -> T | None:
        """Атомарная обобщённая операция создания записи в базе данных

        Аргументы:
            object_create (BaseModel): Pydantic-схема, на основе которой создаётся объект для записи в БД
            session (AsyncSession): Сессия для работы с БД
            
        Исключения:
            exc.IntegrityError: Поднимает ошибку целостности данных на уровень выше
            
        Возвращает:
            T | None: Созданный объект или None (в случае исключения)
        """
        obj = self.model(**object_create.model_dump())
        try:
            session.add(obj)
            await session.commit()
            await session.refresh(obj)
        except exc.IntegrityError:
            await session.rollback()
            raise
        return obj
    
    async def read(
        self,
        id: uuid.UUID,
        session: AsyncSession
    ) -> T | None:
        """Атомарная обобщённая операция получения одной записи из базы данных

        Аргументы:
            id (uuid.UUID): Идентификатор записи
            session (AsyncSession): Сессия для работы с БД

        Возвращает:
            T | None: Полученые объект или None (при отсутствии объекта с таким ID)
        """
        result = await session.execute(select(self.model).where(self.model.id==id))
        obj = result.scalar_one_or_none()
        return obj
    
    async def update(
        self,
        obj: T,
        object_update: BaseModel,
        session: AsyncSession
    ) -> T | None:
        """Атомарная обобщённая операция обновления одной записи в базе данных

        Аргументы:
            obj (T): Изменяемый объект
            object_update (BaseModel): Pydantic-схема, из которой берутся данные для обновления
            session (AsyncSession): Сессия для работы с БД
            
        Исключения:
            exc.IntegrityError: Поднимает ошибку целостности данных на уровень выше

        Возвращает:
            T | None: Изменённый объект или None (в случае исключения)
        """
        for name, value in object_update.model_dump(exclude_unset=True).items():
            if name == "id": # ID никогда не обновляется
                continue
            setattr(obj, name, value)
        try:
            await session.commit()
            await session.refresh(obj)
        except exc.IntegrityError:
            await session.rollback()
            raise
        return obj
    
    async def delete(
        self,
        obj: T,
        session: AsyncSession
    ) -> bool:
        """Атомарная обобщённая операция удаления одной записи из базы данных

        Аргументы:
            obj (T): Объект, который необходимо удалить
            session (AsyncSession): Сессия для работы с БД
            
        Исключения:
            exc.IntegrityError: Поднимает ошибку целостности данных на уровень выше

        Возвращает:
            bool: Результат выполнения операции
        """
        try:
            await session.delete(obj)
            await session.commit()
        except exc.SQLAlchemyError:
            await session.rollback()
            return False
        return True
    