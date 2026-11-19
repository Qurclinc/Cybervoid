"""Операции хеширования и верификации хеша паролей
"""
import asyncio
from passlib.context import CryptContext

# Настройка алгоритма хеширования и его параметров.
# В данном случае взят argon2 и максимально облегчен ввиду низких вычислительных мощностей
pwd_context = CryptContext(
    schemes=["argon2"],
    deprecated="auto",
    argon2__memory_cost=16384, # 16МБ оперативной памяти 
    argon2__time_cost=1, # Минимальная нагрузка на память
    argon2__parallelism=1 # Максимум 1 поток CPU
)

# Хеш-пустышка: проверяется, когда пользователь не найден, чтобы по времени ответа нельзя было
# понять, существует ли логин
DUMMY_HASH = pwd_context.hash("cybervoid-dummy-password")

async def get_password_hash(password: str) -> str:
    """Запускается в отдельном потоке для получения хеша переданного пароля

    Аргументы:
        password (str): Пароль

    Возвращает:
        str: Хеш пароля
    """
    return await asyncio.to_thread(pwd_context.hash, password)

async def verify_password_hash(plain_password: str, hashed_pasword: str) -> bool:
    """Сверяет переданный пароль с эталонным хешем без блокировки основного цикла событий.

    Аргументы:
        plain_password (str): Пароль для проверки
        hashed_pasword (str): Хеш, с которым он должен совпадать

    Возвращает:
        bool: Корректность пароля
    """
    return await asyncio.to_thread(pwd_context.verify, plain_password, hashed_pasword)