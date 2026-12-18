-- Попытки тестов по языкам. Вопросы и ответы хранятся в попытке, чтобы правка банка не меняла старые результаты.
create table quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  quiz text not null,
  level text not null check (level in ('junior', 'middle')),
  questions text[] not null,
  answers jsonb not null default '{}',
  started_at timestamptz not null default now(),
  deadline timestamptz not null,
  finished_at timestamptz,
  score smallint,
  violations smallint not null default 0,
  -- active: идёт, passed / failed: по баллам, violated: нарушение правил
  status text not null default 'active' check (status in ('active', 'passed', 'failed', 'violated'))
);
create index quiz_attempts_user on quiz_attempts (user_id, quiz, level, started_at desc);
create unique index quiz_attempts_one_active on quiz_attempts (user_id) where status = 'active';
