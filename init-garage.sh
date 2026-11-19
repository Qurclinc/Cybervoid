#!/bin/bash
# Первый запуск: рендер garage.toml, разметка (layout) хранилища Garage, затем подъём всего стека.
# Повторный запуск безопасен.
set -e

if [ ! -f .env ]; then
    echo "Error: Missing .env file"
    exit 1
fi

# Export
set -a
source .env
set +a

echo "==> Rendering garage.toml from template"
envsubst < s3/garage.toml.template > s3/garage.toml

docker compose up -d --wait storage

echo "==> Waiting for Garage to be ready..."
until docker compose exec -T storage /garage status >/dev/null 2>&1; do
    sleep 5
done

NODE_ID=$(docker compose exec -T storage /garage node id -q | cut -d'@' -f1)
docker compose exec -T storage /garage layout assign -z dc1 -c 1G "$NODE_ID" || true
docker compose exec -T storage /garage layout apply --version 1 || true

echo "==> Starting the whole stack"
docker compose up -d --build

echo "==> Done. Open http://localhost:3000 (or http://<IP этого компьютера>:3000 с других устройств)"
