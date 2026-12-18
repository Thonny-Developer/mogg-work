-- Подтверждённый Telegram: имя приходит от самого Telegram, когда человек пишет боту.
-- Показывается работодателям и соискателям в переписке, только если человек сам включил.
alter table users add column telegram_username text;
alter table users add column telegram_public boolean not null default false;
