from fastapi import APIRouter, Depends
from security.dependencies import auth

from db.models import User

router = APIRouter(prefix="/dashboard", tags=["Admin"])

@router.get("/")
async def get_dashboard(
    current_user: User = Depends(auth)
):
    pass