import asyncio
import aioboto3
from pathlib import Path
import json
import httpx

from core.config import settings

ADMIN_URL = f"http://{settings.STORAGE_HOST}:3903"
HEADERS = {"Authorization": f"Bearer {settings.GARAGE_ADMIN_TOKEN}"}

async def ensure_s3_resources():
    creds_file = Path(settings.SECRETS_PATH)
    access_key = None
    secret_key = None

    async with httpx.AsyncClient() as client:
        # 1. Проверяем локальный файл с секретами
        if creds_file.exists():
            creds = json.loads(creds_file.read_text())
            access_key = creds.get("access_key_id")
            secret_key = creds.get("secret_access_key")
        
        # 2. Если файла нет — создаем новый ключ в Garage через Admin API
        if not access_key or not secret_key:
            create_response = await client.post(
                url=f"{ADMIN_URL}/v2/CreateKey",
                json={"name": f"{settings.APP_NAME}-key".lower()},
                headers=HEADERS
            )
            
            if create_response.status_code in (400, 409):
                list_resp = await client.get(url=f"{ADMIN_URL}/v2/ListKeys", headers=HEADERS)
                list_resp.raise_for_status()
                keys_list = list_resp.json().get("keys", [])
                target_name = f"{settings.APP_NAME}-key".lower()
                existing = next((k for k in keys_list if k.get("name") == target_name), None)
                if existing:
                    access_key = existing["accessKeyId"]
                    # Файл секретов потерян (например, контейнер пересоздан без volume) —
                    # секрет можно получить у Garage через Admin API
                    info_resp = await client.get(
                        url=f"{ADMIN_URL}/v2/GetKeyInfo",
                        params={"id": access_key, "showSecretKey": "true"},
                        headers=HEADERS
                    )
                    if info_resp.status_code == 200:
                        secret_key = info_resp.json().get("secretAccessKey")
            else:
                create_response.raise_for_status()
                key_data = create_response.json()
                access_key = key_data["accessKeyId"]
                secret_key = key_data["secretAccessKey"]
            
            if access_key and secret_key:
                creds_file.parent.mkdir(parents=True, exist_ok=True)
                creds_file.write_text(json.dumps({
                    "access_key_id": access_key,
                    "secret_access_key": secret_key
                }, indent=4))

        if not access_key or not secret_key:
            raise RuntimeError("Не удалось инициализировать S3 Key для Garage.")

        settings.S3_ACCESS_KEY = access_key
        settings.S3_SECRET_KEY = secret_key

        # 3. Получаем список бакетов через Admin API
        buckets_resp = await client.get(f"{ADMIN_URL}/v2/ListBuckets", headers=HEADERS)
        buckets_resp.raise_for_status()
        existing_buckets = buckets_resp.json()

        # 4. Создаем бакеты и привязываем права ключа через Admin API
        for bucket_name in (settings.S3_AVATARS_BUCKET, settings.S3_ATTACHMENTS_BUCKET):
            target_alias = bucket_name.lower()
            
            matched_bucket = next(
                (b for b in existing_buckets if target_alias in [a.lower() for a in b.get("globalAliases", [])]), 
                None
            )
            
            if matched_bucket:
                bucket_id = matched_bucket["id"]
            else:
                create_bucket_resp = await client.post(
                    f"{ADMIN_URL}/v2/CreateBucket",
                    json={"globalAlias": target_alias},
                    headers=HEADERS
                )
                create_bucket_resp.raise_for_status()
                bucket_id = create_bucket_resp.json()["id"]
            
            await asyncio.sleep(0.3)

            # Выдаем права ключу (обязательно с owner=True, чтобы разрешить конфигурирование сайта)
            allow_resp = await client.post(
                f"{ADMIN_URL}/v2/AllowBucketKey",
                json={
                    "bucketId": bucket_id,
                    "accessKeyId": access_key,
                    "permissions": {"read": True, "write": True, "owner": True}
                },
                headers=HEADERS
            )
            allow_resp.raise_for_status()
            
            await asyncio.sleep(0.3)

    # 5. Включаем веб-доступ через S3 API
    async with aioboto3.Session(
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="garage",
    ).client("s3", endpoint_url=f"http://{settings.STORAGE_HOST}:3900") as s3:
        for bucket_name in (settings.S3_AVATARS_BUCKET, settings.S3_ATTACHMENTS_BUCKET):
            await s3.put_bucket_website(
                Bucket=bucket_name.lower(),
                WebsiteConfiguration={
                    'IndexDocument': {'Suffix': 'index.html'},
                }
            )

async def get_s3_session() -> aioboto3.Session:
    s3_session = aioboto3.Session(
        aws_access_key_id=settings.S3_ACCESS_KEY,
        aws_secret_access_key=settings.S3_SECRET_KEY,
        region_name="garage",
    )
    return s3_session