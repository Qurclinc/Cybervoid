from contextlib import asynccontextmanager

from uvicorn import config, Server
from fastapi import FastAPI, Request, responses
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError

from api import api_router
from core.config import settings
from core.exceptions import AppException
from db.db_helper import db_helper
from db.init_tables import init_tables
from services.s3_service import ensure_s3_resources

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with db_helper.session_factory() as session:
        await init_tables(session)
    await ensure_s3_resources()
    yield

app = FastAPI(lifespan=lifespan)
app.include_router(api_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException):
    return responses.JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
    )
    
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    error_messages = []
    for err in exc.errors():
        field = err["loc"][-1] if err.get("loc") else "unknown_field"
        msg = err.get("msg", "Invalid value")
        error_messages.append(f"{field}: {msg}")
    
    error_text = "; ".join(error_messages)
    
    return responses.JSONResponse(
        status_code=422, # Стандартный статус для ошибок валидации
        content={"detail": error_text}, 
    )

cfg = config.Config(
    app=app,
    host="0.0.0.0",
    port=8000,
)

server = Server(cfg)