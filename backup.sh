#!/usr/bin/env bash
# Сохраняет базу в ~/mogg-work/backups и оставляет 7 последних копий.
# На сервере запускается каждый день в 03:30 (ставит deploy.sh).
# Восстановить: docker compose exec -T db pg_restore -U mogg -d mogg --clean --if-exists < backups/файл.dump
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups
sudo=; [[ $(id -u) = 0 ]] || sudo=sudo
file=backups/mogg-$(date +%F-%H%M).dump
$sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T db pg_dump -U mogg -Fc mogg > "$file.part"
mv "$file.part" "$file"
ls -1t backups/*.dump | tail -n +8 | xargs -r rm --
echo "$file"
