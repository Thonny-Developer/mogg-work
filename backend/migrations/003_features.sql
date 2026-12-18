-- Переписка по отклику. Непрочитанное считается от момента, когда сторона последний раз открывала переписку.
alter table applications
  add column seeker_seen_at timestamptz not null default now(),
  add column employer_seen_at timestamptz not null default now(),
  add column invited boolean not null default false;

create table messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications on delete cascade,
  author_id uuid not null references users on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_thread on messages (application_id, created_at);

-- Избранные вакансии
create table favorites (
  user_id uuid not null references users on delete cascade,
  vacancy_id uuid not null references vacancies on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, vacancy_id)
);

-- Сохранённый поиск: о новых подходящих вакансиях приходит письмо
create table saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  q text not null default '',
  words text[] not null default '{}',
  stack text[] not null default '{}',
  min int not null default 0,
  remote boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, q, stack, min, remote)
);
create index saved_searches_user on saved_searches (user_id);

-- Открытое резюме видно работодателям в каталоге и по ссылке. Ссылка не раскрывает id аккаунта.
alter table resumes
  add column open boolean not null default false,
  add column share_id uuid not null default gen_random_uuid() unique;
create index resumes_open on resumes (updated_at desc) where open;

-- Просмотры вакансии по дням
create table vacancy_views (
  vacancy_id uuid not null references vacancies on delete cascade,
  day date not null,
  n int not null default 1,
  primary key (vacancy_id, day)
);

-- Шаблоны ответов работодателя
create table reply_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('interview', 'reject', 'message')),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index reply_templates_owner on reply_templates (owner_id, created_at);
-- Готовые шаблоны добавляются один раз: удалённые не возвращаются
alter table users add column templates_ready boolean not null default false;
