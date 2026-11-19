from fastapi import APIRouter
from .chat import router as chat_router
from .member import router as member_router

router = APIRouter(prefix="/chat")
router.include_router(chat_router)
router.include_router(member_router)
