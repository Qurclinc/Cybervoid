from fastapi import APIRouter
from .user import router as user_router
from .chat import router as chat_router
from .post import router as post_router
from .messages import router as message_router
from .media import router as media_router
from .ws import router as ws_router
from .dashboard import router as dashboard_router

v1_router = APIRouter(prefix="/v1")

v1_router.include_router(user_router)
v1_router.include_router(chat_router)
v1_router.include_router(post_router)
v1_router.include_router(message_router)
v1_router.include_router(media_router)
v1_router.include_router(ws_router)
v1_router.include_router(dashboard_router)