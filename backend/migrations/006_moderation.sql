-- Жалобы на вакансии и резюме. Одна жалоба от человека на один объект.
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('vacancy', 'resume')),
  target_id uuid not null,
  reason text not null check (reason in ('fake', 'fraud', 'discrimination', 'offensive', 'spam', 'other')),
  comment text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  -- hidden: объект снят, dismissed: нарушений нет
  resolution text check (resolution in ('hidden', 'dismissed')),
  unique (reporter_id, kind, target_id)
);
create index reports_open on reports (created_at) where resolved_at is null;

-- Снятая модератором вакансия закрыта навсегда, автор видит причину
alter table vacancies add column blocked_reason text;

-- Заблокированный пользователь не может войти, его вакансии закрыты, резюме скрыто
alter table users add column banned_at timestamptz;

-- Скрытое модератором резюме владелец снова открыть не может
alter table resumes add column blocked_at timestamptz;
