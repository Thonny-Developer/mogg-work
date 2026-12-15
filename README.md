# Mogg Work

Поиск работы в IT по стеку и зарплате: приложение, сайт и общий сервер.

| Папка | Что внутри |
| --- | --- |
| `mobile` | Приложение: Expo SDK 58, работает в Expo Go |
| `web` | Сайт: Next.js 16 |
| `backend` | API: Fastify 5, PostgreSQL 18 |

## Запуск

```bash
cp .env.example .env
docker compose up -d --build
```

Сайт откроется на http://localhost:3000, API отвечает на http://localhost:4000/api/health.

Приложение запускается отдельно, когда сервер уже работает:

```bash
cd mobile
npm install
npm start
```

Отсканируйте QR-код в Expo Go. Если телефон в другой сети, запустите `npx expo start --tunnel`.

## Почта и документы

При регистрации на почту приходит код из шести цифр. Настройки SMTP задаются в `.env`. Пока `SMTP_HOST` пуст, письма не уходят, а код виден в журнале: `docker compose logs backend`.

Политика конфиденциальности и соглашение лежат в `backend/src/legal.ts`, их показывают и сайт, и приложение. Имя и почту ответственного задают `LEGAL_OPERATOR` и `LEGAL_CONTACT`. Если меняете текст, обновите дату в `LEGAL_VERSION` и `updated`.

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

Чтобы приложение работало с этим сервером, укажите его адрес при запуске или сборке:

```bash
EXPO_PUBLIC_API_URL=https://moggwork.kz npm start
```

Копия базы:

```bash
docker compose exec db pg_dump -U mogg mogg > backup.sql
```

## Проверка

```bash
cd backend && npm run typecheck && TEST_DATABASE_URL=postgres://mogg:mogg@localhost:5432/mogg_test npm test
cd web && npx tsc --noEmit && npm run build
cd mobile && npm run typecheck && npm run lint
```

Тестам бэкенда нужна отдельная база, в её названии должно быть слово `test`.
