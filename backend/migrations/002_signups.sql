-- Регистрация, которая ждёт код из письма. Аккаунт появляется только после подтверждения.
-- id знает лишь тот, кто начал регистрацию: чужой код к чужому паролю не подойдёт.
create table signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  code_hash text not null,
  terms text not null,
  attempts smallint not null default 0,
  sends smallint not null default 1,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index signups_email on signups (email);

-- Какую редакцию документов принял человек и когда. У старых аккаунтов пусто.
alter table users add column terms text, add column terms_at timestamptz;
