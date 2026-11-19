import warnings
from pydantic import model_validator
from pydantic_settings import BaseSettings

from dotenv import load_dotenv

load_dotenv()

class Settings(BaseSettings):
    """Настройки и чувствительные данные из приложения, доступ к переменным окружения"""
    APP_NAME: str = "Cybervoid"
    SECRET_KEY: str
    
    IS_PRODUCTION: bool
    
    POSTGRES_USER: str = "pguser"
    POSTGRES_PASSWORD: str = "pgpassword"
    POSTGRES_DB: str = "cybervoid_db"
    
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_DAYS: int = 14
    
    GARAGE_RPC_SECRET: str
    GARAGE_ADMIN_TOKEN: str
    GARAGE_WEB_DOMAIN: str
    S3_ACCESS_KEY: str | None = None
    S3_SECRET_KEY: str | None = None
    
    S3_AVATARS_BUCKET: str = "cybervoid-avatars"
    S3_ATTACHMENTS_BUCKET: str = "cybervoid-attachments"
    
    MAX_AVATAR_SIZE: int = 5 * 1024 * 1024 # 5 МБ
    MAX_ATTACHMENT_SIZE: int = 50 * 1024 * 1024 # 50 МБ
    
    # Кука сессии только по HTTPS. Включать, когда сайт отдаётся через HTTPS:
    # по обычному http браузер не сохранит Secure-куку (кроме localhost), и вход «не держится»
    COOKIE_SECURE: bool = False

    # Публичный префикс медиафайлов. По умолчанию относительный: файлы раздаёт тот же хост, что и сайт
    # (nginx в контейнере frontend / dev-прокси Vite проксируют /media/<bucket>/<key> в Garage),
    # поэтому ссылки работают с любого устройства. Можно задать абсолютный, например https://cdn.example.com/media
    MEDIA_PUBLIC_URL: str = "/media"

    # Разрешённые для веба источники (CORS и Origin у WebSocket). Запросы с того же хоста, что и сайт
    # (Origin совпадает с Host), разрешены всегда — см. security/dependencies.py
    ALLOWED_ORIGINS: list[str] = [
        "http://localhost",
        "http://localhost:8080",
        "http://127.0.0.1",
        "http://localhost:3000",
    ]

    def media_url(self, bucket: str, key: str) -> str:
        """Публичная ссылка на файл в бакете"""
        return f"{self.MEDIA_PUBLIC_URL.rstrip('/')}/{bucket}/{key}"

    
    @property
    def POSTGRES_HOST(self):
        return "postgres" if self.IS_PRODUCTION else "localhost"
    
    @property
    def SYNC_DB_URI(self):
        return (
            f"postgresql+psycopg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_HOST}:5432/{self.POSTGRES_DB}"
        )
    
    @property
    def DB_URI(self):
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_HOST}:5432/{self.POSTGRES_DB}"
        )
        
    @property
    def SECRETS_PATH(self):
        if self.IS_PRODUCTION:
            return "/etc/secrets/secrets.json"
        return "secrets.json"
    
    @property
    def STORAGE_HOST(self):
        return "storage" if self.IS_PRODUCTION else "localhost"

        
settings = Settings()