#!/usr/bin/env bash
# Выкладывает сайт, бэкенд и базу на сервер с Ubuntu или Debian.
#   ./deploy.sh root@203.0.113.10                 адрес вида 203-0-113-10.sslip.io
#   ./deploy.sh root@203.0.113.10 moggwork.kz     свой домен, уже направленный на сервер
# Повторный запуск обновляет код, база и пароли остаются.
set -euo pipefail

target=${1:?Укажите сервер: ./deploy.sh пользователь@IP [домен]}
host=${target#*@}
domain=${2:-}
if [[ -z $domain ]]; then
  [[ $host =~ ^[0-9]+(\.[0-9]+){3}$ ]] || { echo 'Укажите IP сервера или домен вторым аргументом' >&2; exit 1; }
  domain=${host//./-}.sslip.io
fi
[[ $domain =~ ^[A-Za-z0-9.-]+$ ]] || { echo 'Домен записан неверно' >&2; exit 1; }

cd "$(dirname "$0")"
[[ -z $(git status --porcelain -- backend web docker-compose.yml docker-compose.prod.yml Caddyfile) ]] ||
  echo 'Есть незакоммиченные правки, на сервер уйдёт последний коммит.' >&2

archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
git archive --format=tar.gz -o "$archive" HEAD backend web docker-compose.yml docker-compose.prod.yml Caddyfile

ssh "$target" 'mkdir -p mogg-work && cat > mogg-work/release.tgz' < "$archive"
ssh "$target" "DOMAIN='$domain' bash -s" <<'REMOTE'
set -euo pipefail
cd ~/mogg-work
sudo=; [[ $(id -u) = 0 ]] || sudo=sudo

if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | $sudo sh
fi

# Старый код убираем целиком, чтобы не остались удалённые файлы. Пароли в .env и данные в томах не трогаем.
rm -rf backend web
tar xzf release.tgz && rm release.tgz

if [[ ! -f .env ]]; then
  umask 077
  {
    echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)"
    echo "SEED_DEMO=1"
    echo "DEMO_PASSWORD=$(openssl rand -hex 8)"
  } > .env
fi
sed -i '/^DOMAIN=/d' .env
echo "DOMAIN=$DOMAIN" >> .env

compose="$sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$compose up -d --build --wait --wait-timeout 300 --remove-orphans
# Caddyfile подключён файлом, поэтому новый текст виден только после перезапуска
$compose restart caddy
$compose ps
echo "Пароль демо-аккаунтов: $(grep ^DEMO_PASSWORD= .env | cut -d= -f2)"
REMOTE

echo "Проверяю https://$domain"
curl -fsS --retry 12 --retry-delay 5 --retry-all-errors "https://$domain/api/health" && echo && echo "Готово: https://$domain"
