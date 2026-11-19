from fastapi import APIRouter

from .users import router as user_router
from .auth import router  as auth_router
from .friends import router as friends_router
from .block import router as block_router

router = APIRouter(prefix="/user")
router.include_router(user_router)
router.include_router(auth_router)
router.include_router(friends_router)
router.include_router(block_router)