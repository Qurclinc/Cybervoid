from fastapi import APIRouter
from .comments import router as comments_router
from .posts import router as posts_router
from .likes import router as likes_router

router = APIRouter(prefix="/post")
router.include_router(comments_router)
router.include_router(posts_router)
router.include_router(likes_router)
