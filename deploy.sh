#!/usr/bin/env bash
# Выкладывает сайт, бэкенд и базу на сервер с Ubuntu или Debian.
#   ./deploy.sh root@203.0.113.10                 адрес вида 203-0-113-10.sslip.io
#   ./deploy.sh root@203.0.113.10 moggwork.kz     свой домен, уже направленный на сервер
#   BEHIND_PROXY=1 ./deploy.sh имя@адрес домен    HTTPS держит хостинг и шлёт запросы на порт 80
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

site=$domain
proxies=127.0.0.1/32
if [[ ${BEHIND_PROXY:-0} = 1 ]]; then
  site=:80
  proxies=private_ranges
fi

cd "$(dirname "$0")"
[[ -z $(git status --porcelain -- backend web docker-compose.yml docker-compose.prod.yml Caddyfile backup.sh) ]] ||
  echo 'Есть незакоммиченные правки, на сервер уйдёт последний коммит.' >&2

archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
git archive --format=tar.gz -o "$archive" HEAD backend web docker-compose.yml docker-compose.prod.yml Caddyfile backup.sh

ssh "$target" 'mkdir -p mogg-work && cat > mogg-work/release.tgz' < "$archive"
# Почта и сведения об операторе берутся из .env на этом компьютере
if [[ -f .env ]]; then
  { grep -E '^(SMTP_[A-Z]+|MAIL_FROM|LEGAL_[A-Z]+|ADMIN_EMAILS|TELEGRAM_BOT_TOKEN)=.+' .env || true; } |
    ssh "$target" 'umask 077; cat > mogg-work/.env.mail'
fi
ssh "$target" "SITE='$site' TRUSTED_PROXIES='$proxies' PUBLIC_URL='https://$domain' bash -s" <<'REMOTE'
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
if [[ -s .env.mail ]]; then
  sed -i -E '/^(SMTP_[A-Z]+|MAIL_FROM|LEGAL_[A-Z]+|ADMIN_EMAILS|TELEGRAM_BOT_TOKEN)=/d' .env
  cat .env.mail >> .env
fi
rm -f .env.mail
sed -i '/^SITE=/d; /^TRUSTED_PROXIES=/d; /^PUBLIC_URL=/d' .env
printf 'SITE=%s\nTRUSTED_PROXIES=%s\nPUBLIC_URL=%s\n' "$SITE" "$TRUSTED_PROXIES" "$PUBLIC_URL" >> .env

compose="$sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$compose up -d --build --wait --wait-timeout 300 --remove-orphans
# Caddyfile подключён файлом, поэтому новый текст виден только после перезапуска
$compose restart caddy
$compose ps

# Копия базы каждый день в 03:30, хранится 7 последних
command -v crontab >/dev/null || { $sudo apt-get update -qq && $sudo apt-get install -y -qq cron; }
( crontab -l 2>/dev/null | grep -v 'mogg-work/backup.sh' || true
  echo "30 3 * * * $HOME/mogg-work/backup.sh >> $HOME/mogg-work/backups.log 2>&1" ) | crontab -
echo "Пароль демо-аккаунтов: $(grep ^DEMO_PASSWORD= .env | cut -d= -f2)"
REMOTE

echo "Проверяю https://$domain"
curl -fsS --retry 12 --retry-delay 5 --retry-all-errors "https://$domain/api/health" && echo && echo "Готово: https://$domain"
