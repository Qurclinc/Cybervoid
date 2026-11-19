"""Основные фикстуры
"""

import pytest
from httpx import AsyncClient, ASGITransport, Cookies
from sqlalchemy import text
from extensions import app

from db.db_helper import db_helper
from db.models import User
from security.security import get_password_hash
from core.enums import Role

    
#TODO: ДОПИСАТЬ ТЕСТЫ
    
@pytest.fixture(autouse=True)
async def clean_database():
    """Очистка базы данных перед каждым тестированием"""
    
    async with db_helper.session_factory() as session:
        await session.execute(text("TRUNCATE chat_members, messages, friendships, blocks, chats, users RESTART IDENTITY CASCADE;"))
        await session.commit()
    
    yield
        
    await db_helper.engine.dispose()
        
        
@pytest.fixture
async def client():
    """Асинхронный клиент для отправки запросов"""
    
    cookies = Cookies()
    
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://localhost",
        cookies=cookies,
    ) as ac:
        yield ac
        
# Users
        
@pytest.fixture
async def base_users(client: AsyncClient):
    """Гарантия существования базовых пользователей"""
    
    URL = "/api/v1/user/auth/register"
    # Первый пользователь
    await client.post(
        url=URL,
        json={
            "email": "cxder@cybervoid.ru",
            "username": "cxder",
            "password": "cxder123",
            "password2": "cxder123",
            "display_name": "CXDER"
        }
    )
    
    # Второй пользователь
    await client.post(
        url=URL,
        json={
            "email": "m43s7r0@cybervoid.ru",
            "username": "M43s7r0",
            "password": "aboba123",
            "password2": "aboba123",
            "display_name": "M43s7r0."
        }
    )
    
    # Третий пользователь
    await client.post(
            url=URL,
            json={
                "email": "william@cybervoid.ru",
                "username": "user0635",
                "password": "aboba123",
                "password2": "aboba123",
                "display_name": "William"
            }
        )
    
    #TODO: Вынести OWNER-инициализацию в db_init слой и распихать креды в .env
    async with db_helper.session_factory() as session:
        owner = User(
            email="owner@cybervoid.ru",
            username="owner",
            password_hash=await get_password_hash("owner123"),
            display_name="The God.",
            role=Role.OWNER
        )
        session.add(owner)
        await session.commit()
    
@pytest.fixture
async def client_cxder():
    """Сессия первого пользователя"""
    cookies = Cookies()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://localhost",
        cookies=cookies
    ) as ac:
        await ac.post(
            url="/api/v1/user/auth/login",
            json={
                "login": "cxder@cybervoid.ru",
                "password": "cxder123"
            }
        )
        
        yield ac

@pytest.fixture
async def client_m43s7r0():
    """Сессия второго пользователя"""
    cookies = Cookies()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://localhost",
        cookies=cookies
    ) as ac:
        await ac.post(
            url="/api/v1/user/auth/login",
            json={
                "login": "m43s7r0@cybervoid.ru",
                "password": "aboba123"
            }
        )
        yield ac
        
@pytest.fixture
async def client_william():
    """Сессия третьего пользователя"""
    cookies = Cookies()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://localhost",
        cookies=cookies
    ) as ac:
        await ac.post(
            url="/api/v1/user/auth/login",
            json={
                "login": "user0635",
                "password": "aboba123",
            }
        )
        yield ac