from fastapi import APIRouter, Depends, UploadFile, File
from security.dependencies import auth
from db.models import User
from schemas import AttachmentCreate
from services.media_service import media_service

router = APIRouter(prefix="/media", tags=["Media"])

@router.post(
    "/attachment", 
    summary="Загрузить вложение",
    description="Загружает файл в S3 (до 50 МБ) и возвращает метаданные для отправки сообщения. "
                "Прикрепить вложение может только загрузивший его пользователь, и только к одному сообщению.",
    responses={
        413: {"description": "Файл слишком большой"}
    }
)
async def upload_attachment(
    file: UploadFile = File(...),
    current_user: User = Depends(auth)
) -> AttachmentCreate:
    return await media_service.upload_media(file, current_user.id)