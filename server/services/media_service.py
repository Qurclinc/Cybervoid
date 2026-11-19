import os
import uuid
import uuid6
import mimetypes
from typing import List
from botocore.exceptions import ClientError
from fastapi import UploadFile

from core.config import settings
from core.exceptions import FileTooLarge, UnsupportedFileType, InvalidAttachment
from schemas import AttachmentCreate
from services.s3_service import get_s3_session

# Бакеты раздаются как веб-сайт, поэтому всё, что браузер может исполнить (html, svg, js...),
# отдаётся как скачиваемый файл, а не отображается
AVATAR_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
INLINE_TYPES = AVATAR_TYPES | {
    "video/mp4", "video/webm",
    "audio/mpeg", "audio/ogg", "audio/wav", "audio/webm",
    "application/pdf", "text/plain",
}
FALLBACK_TYPE = "application/octet-stream"

class MediaService:
    """Сервисный слой работы с файлами в S3-хранилище"""

    def __init__(self):
        self.endpoint = f"http://{settings.STORAGE_HOST}:3900"

    @staticmethod
    def _file_size(file: UploadFile) -> int:
        """Размер файла. UploadFile.size может отсутствовать, поэтому при необходимости меряем сами"""
        if file.size is not None:
            return file.size
        file.file.seek(0, os.SEEK_END)
        size = file.file.tell()
        file.file.seek(0)
        return size

    async def _upload_file(
        self,
        file: UploadFile,
        bucket: str,
        content_type: str,
        key_prefix: str = ""
    ) -> str:
        """Загружает файл в бакет и возвращает его ключ

        Аргументы:
            file (UploadFile): Загружаемый файл
            bucket (str): Бакет
            content_type (str): Content-Type, с которым файл будет раздаваться
            key_prefix (str, optional): Префикс ключа. По умолчанию пустой

        Возвращает:
            str: Ключ файла в хранилище
        """
        ext = "" if content_type == FALLBACK_TYPE else (mimetypes.guess_extension(content_type) or "")
        storage_key = f"{key_prefix}{uuid6.uuid6().hex}{ext}"

        extra_args = {"ContentType": content_type}
        if content_type not in INLINE_TYPES:
            extra_args["ContentDisposition"] = "attachment"

        session = await get_s3_session()
        async with session.client("s3", endpoint_url=self.endpoint) as s3_client:
            await s3_client.upload_fileobj(
                file.file,
                bucket,
                storage_key,
                ExtraArgs=extra_args
            )

        return storage_key

    async def _delete_file(
        self,
        storage_key: str,
        bucket: str
    ):
        if not storage_key:
            return

        session = await get_s3_session()

        async with session.client("s3", endpoint_url=self.endpoint) as s3_client:
            await s3_client.delete_object(Bucket=bucket, Key=storage_key)

    @staticmethod
    def _attachment_prefix(uploader_id: uuid.UUID) -> str:
        """Префикс ключа вложения. По нему проверяется, что вложение прикрепляет тот, кто его загрузил"""
        return f"{uploader_id.hex}/"

    async def upload_avatar(self, file: UploadFile) -> str:
        """Загружает аватар. Допускаются только изображения

        Исключения:
            UnsupportedFileType: Файл не является изображением
            FileTooLarge: Превышен размер
        """
        if file.content_type not in AVATAR_TYPES:
            raise UnsupportedFileType()
        if self._file_size(file) > settings.MAX_AVATAR_SIZE:
            raise FileTooLarge()
        return await self._upload_file(file, settings.S3_AVATARS_BUCKET, file.content_type)

    async def delete_avatar(self, storage_key: str):
        await self._delete_file(storage_key, settings.S3_AVATARS_BUCKET)

    async def upload_media(self, file: UploadFile, uploader_id: uuid.UUID) -> AttachmentCreate:
        """Загружает вложение. Возвращает метаданные для последующей отправки сообщения

        Исключения:
            FileTooLarge: Превышен размер
        """
        size = self._file_size(file)
        if size > settings.MAX_ATTACHMENT_SIZE:
            raise FileTooLarge()

        content_type = file.content_type if file.content_type in INLINE_TYPES else FALLBACK_TYPE
        storage_key = await self._upload_file(
            file,
            settings.S3_ATTACHMENTS_BUCKET,
            content_type,
            self._attachment_prefix(uploader_id)
        )

        return AttachmentCreate(
            storage_key=storage_key,
            original_name=os.path.basename(file.filename or "file")[:255] or "file",
            mime_type=content_type,
            size_bytes=size
        )

    async def verify_attachments(
        self,
        attachments: List[AttachmentCreate],
        uploader_id: uuid.UUID
    ) -> List[AttachmentCreate]:
        """Сверяет присланные клиентом вложения с хранилищем: файл должен существовать и быть
        загружен этим же пользователем. Тип и размер берутся из хранилища, а не от клиента

        Аргументы:
            attachments (List[AttachmentCreate]): Вложения от клиента
            uploader_id (uuid.UUID): ID отправителя сообщения

        Исключения:
            InvalidAttachment: Чужой, несуществующий или повторяющийся файл

        Возвращает:
            List[AttachmentCreate]: Проверенные вложения
        """
        if not attachments:
            return []

        prefix = self._attachment_prefix(uploader_id)
        keys = [att.storage_key for att in attachments]
        if len(set(keys)) != len(keys) or not all(key.startswith(prefix) for key in keys):
            raise InvalidAttachment()

        verified = []
        session = await get_s3_session()
        async with session.client("s3", endpoint_url=self.endpoint) as s3_client:
            for att in attachments:
                try:
                    head = await s3_client.head_object(
                        Bucket=settings.S3_ATTACHMENTS_BUCKET,
                        Key=att.storage_key
                    )
                except ClientError:
                    raise InvalidAttachment()

                verified.append(AttachmentCreate(
                    storage_key=att.storage_key,
                    original_name=os.path.basename(att.original_name) or "file",
                    mime_type=head.get("ContentType") or FALLBACK_TYPE,
                    size_bytes=head["ContentLength"]
                ))
        return verified

    async def delete_media(self, storage_key: str):
        await self._delete_file(storage_key, settings.S3_ATTACHMENTS_BUCKET)

media_service = MediaService()
