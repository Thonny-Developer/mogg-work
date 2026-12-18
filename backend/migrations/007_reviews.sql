-- Когда кандидата позвали на интервью. Статус потом может смениться на отказ, а право на отзыв остаётся.
alter table applications add column interviewed_at timestamptz;
update applications set interviewed_at = updated_at where status = 'interview';

-- Ставится само при любом пути к интервью: решение работодателя, приглашение, время встречи
create function mark_interviewed() returns trigger language plpgsql as $$
begin
  if new.status = 'interview' and new.interviewed_at is null then new.interviewed_at := now(); end if;
  return new;
end $$;
create trigger applications_interviewed before insert or update of status on applications
  for each row execute function mark_interviewed();

-- Отзыв о компании. Один от человека, автор не показывается.
create table company_reviews (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  author_id uuid not null references users on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  pros text not null default '',
  cons text not null default '',
  reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  hidden_at timestamptz,
  unique (company_id, author_id)
);
create index company_reviews_company on company_reviews (company_id, created_at desc) where hidden_at is null;

alter table reports drop constraint reports_kind_check;
alter table reports add constraint reports_kind_check check (kind in ('vacancy', 'resume', 'review'));
