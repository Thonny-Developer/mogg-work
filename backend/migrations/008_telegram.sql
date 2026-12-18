-- Уведомления в Telegram. Привязка: сайт выдаёт код, человек отправляет его боту командой /start.
alter table users add column telegram_chat_id bigint unique;
alter table users add column telegram_link_token uuid unique;
alter table users add column telegram_link_expires timestamptz;
