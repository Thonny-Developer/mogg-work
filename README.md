# Mogg Work

Поиск работы в IT по стеку и зарплате: сайт и сервер.

| Папка | Что внутри |
| --- | --- |
| `web` | Сайт: Next.js 16 |
| `backend` | API: Fastify 5, PostgreSQL 18 |

## Запуск

```bash
cp .env.example .env
docker compose up -d --build
```

Сайт откроется на http://localhost:3000, API отвечает на http://localhost:4000/api/health.

## Почта и документы

При регистрации на почту приходит код из шести цифр. Настройки SMTP задаются в `.env`. Пока `SMTP_HOST` пуст, письма не уходят, а код виден в журнале: `docker compose logs backend`.

Политика конфиденциальности и соглашение лежат в `backend/src/legal.ts`, их показывает сайт. Имя и почту ответственного задают `LEGAL_OPERATOR` и `LEGAL_CONTACT`. Если меняете текст, обновите дату в `LEGAL_VERSION` и `updated`.

Модераторы задаются в `ADMIN_EMAILS` (почты через запятую). Им в профиле видна ссылка на `/admin`: жалобы, снятие вакансий и резюме, блокировка аккаунтов.

Уведомления в Telegram включаются токеном бота от @BotFather в `TELEGRAM_BOT_TOKEN`. Бот сам опрашивает Telegram, внешний адрес для него не нужен. В профиле появится кнопка «Подключить Telegram».

## Демо-аккаунты

Создаются в пустой базе при `SEED_DEMO=1`. Пароль задаёт `DEMO_PASSWORD`, в примере это `demo12345`.

- `seeker@moggwork.example`: резюме и отклики во всех статусах
- `employer@moggwork.example`: вакансии и отклики на них

Компании и вакансии вымышленные.

## Выкладка на сервер

Нужен сервер с Ubuntu или Debian, от 2 ГБ памяти, открытые порты 80 и 443, вход по SSH-ключу.

```bash
./deploy.sh root@203.0.113.10               # адрес 203-0-113-10.sslip.io
./deploy.sh root@203.0.113.10 moggwork.kz   # свой домен
BEHIND_PROXY=1 ./deploy.sh moggwork@moggwork.hosting.thonny.dev moggwork.hosting.thonny.dev   # HTTPS держит хостинг
```

Скрипт ставит Docker, создаёт пароли, собирает контейнеры и получает сертификат HTTPS. Настройки почты он берёт из вашего `.env`. Повторный запуск обновляет код и не трогает базу. На сервер уходит последний коммит.

Копии базы сервер делает сам каждый день в 03:30 в `~/mogg-work/backups`, хранит 7 последних. Сделать копию сейчас и скачать её себе:

```bash
ssh имя@сервер mogg-work/backup.sh
scp 'имя@сервер:mogg-work/backups/*.dump' ./backups/
```

Восстановить: `docker compose exec -T db pg_restore -U mogg -d mogg --clean --if-exists < файл.dump`.

## Проверка

```bash
cd backend && npm run typecheck && TEST_DATABASE_URL=postgres://mogg:mogg@localhost:5432/mogg_test npm test
cd web && npx tsc --noEmit && npm run build
```

Тестам бэкенда нужна отдельная база, в её названии должно быть слово `test`.
