-- Сопроводительное письмо. Оно же первое сообщение в переписке.
alter table applications add column letter text not null default '';

-- Файлы храним в базе: одна резервная копия покрывает всё, отдельный том не нужен
create table files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('avatar', 'certificate')),
  mime text not null,
  size int not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create index files_owner on files (owner_id, kind);

alter table users add column avatar_id uuid references files on delete set null;
