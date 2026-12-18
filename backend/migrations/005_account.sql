-- Восстановление пароля: код из письма, как при регистрации
create table password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  email text not null,
  code_hash text not null,
  attempts smallint not null default 0,
  sends smallint not null default 1,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index password_resets_email on password_resets (email);

-- Какие письма человек хочет получать
alter table users
  add column notify_status boolean not null default true,
  add column notify_messages boolean not null default true,
  add column notify_searches boolean not null default true,
  -- Ссылка «отписаться» в письме работает без входа
  add column unsubscribe_token uuid not null default gen_random_uuid() unique;

-- Логотип компании
alter table files drop constraint files_kind_check;
alter table files add constraint files_kind_check check (kind in ('avatar', 'certificate', 'logo'));
alter table companies add column logo_id uuid references files on delete set null;

-- Время интервью: работодатель предлагает слоты, кандидат выбирает один
create table interview_slots (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications on delete cascade,
  starts_at timestamptz not null,
  minutes smallint not null default 45 check (minutes between 15 and 240),
  place text not null default '',
  chosen boolean not null default false,
  created_at timestamptz not null default now()
);
create index interview_slots_application on interview_slots (application_id, starts_at);
