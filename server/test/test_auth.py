"""
Блок проверки:
- Штатная регистрация, авторизация и доступ к защищённому эндпоинту
- Некорректная регистрация, включая:
    - Использованный Email;
    - Использованный Username;
    - Несовпадающие пароли;
    - Пустой Email;
    - Пустой Username;
    - Пустое отображаемое имя;
- Некорректная авторизация, включая:
    - Несуществующий логин;
    - Несуществующий пароль;
    - Пустой логин;
    - Пустой пароль;
    - Управляющий SQL символ;
"""

import pytest
from httpx import AsyncClient

@pytest.mark.anyio
async def test_register_and_login(client: AsyncClient):
    """Проверка корректной регистрации"""
    
    # 1. Регистрация в системе
    response = await client.post(
        url="/api/v1/user/auth/register",
        json={
            "email": "aboba@mail.ru",
            "username": "Aboba",
            "password": "aboba123",
            "password2": "aboba123",
            "display_name": "Aboba Z"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == "Aboba"
    
    # 2. Аутентификация в системе
    login_response = await client.post("/api/v1/user/auth/login", json={
        "login": "Aboba",
        "password": "aboba123"
    })
    assert login_response.status_code == 200
    assert "access_token" in login_response.cookies

    # 3. Запрос к защищенному эндпоинту /me с использованием куки
    me_response = await client.get("/api/v1/user/me")
    assert me_response.status_code == 200
    assert me_response.json()["username"] == "Aboba"
    
    
### Регистрация
@pytest.mark.anyio
@pytest.mark.parametrize(
    "payload, expected_status", [
        (
            # 1. Занятый Email
            {"email": "cxder@cybervoid.ru", "username": "aboba", "password": "aboba123", "password2": "aboba123", "display_name": "Aboba"},
            400
        ),
        (
            # 2. Занятый Username
            {"email": "aboba@mail.ru", "username": "cxder", "password": "aboba123", "password2": "aboba123", "display_name": "Aboba 2"},
            400
        ),
        (
            # 3. Разные пароли
            {"email": "aboba@mail.ru", "username": "aboba", "password": "aboba1234", "password2": "aboba123", "display_name": "Aboba 2"},
            400
        ),
        (
            # 4. Пустой / невалидный Email
            {"email": "", "username": "aboba", "password": "aboba1234", "password2": "aboba123", "display_name": "Aboba 2"},
            422
        ),
        (
            # 5. Пустой Username
            {"email": "aboba@mail.ru", "username": "", "password": "aboba123", "password2": "aboba123", "display_name": "Aboba 2"},
            422
        ),
        (
            # 6. Пустой Display Name
            {"email": "aboba@mail.ru", "username": "aboba", "password": "aboba123", "password2": "aboba123", "display_name": ""},
            422
        ),
    ]
)
async def test_register_validations(client: AsyncClient, base_users, payload, expected_status):
    """Прогонка всех негативных сценариев регистрации"""
    
    response = await client.post(
        url="/api/v1/user/auth/register",
        json=payload
    )
    assert response.status_code == expected_status

    
### Авторизация

@pytest.mark.anyio
@pytest.mark.parametrize(
    "payload, expected_status", [
        (
            # 1. Несуществующий логин (неотличим от неверного пароля)
            { "login": "none@cybervoid.ru", "password": "cxder123" },
            403
        ),
        (
            # 2. Некорректный пароль
            { "login": "cxder@cybervoid.ru", "password": "invalidpassswd123" },
            403
        ),
        (
            # 3. Пустой логин
            { "login": "", "password": "invalidpassswd123" },
            403
        ),
        (
            # 4. Пустой пароль
            { "login": "cxder@cybervoid.ru", "password": "" },
            403
        ),
        (
            # 5. Попытка инъекции
            { "login": "cxder@cybervoid.ru", "password": "ab' OR (1=1) -- a" },
            403
        ),
    ]
)
async def test_login_validations(client: AsyncClient, base_users, payload, expected_status):
    """Прогонка негативных вариантов авторизации"""
    
    response = await client.post(
        url="/api/v1/user/auth/login",
        json=payload
    )
    
    assert response.status_code == expected_status