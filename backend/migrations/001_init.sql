create extension if not exists pg_trgm;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- Хранится только хеш токена: утечка базы не даёт войти в чужой аккаунт
create table sessions (
  token_hash bytea primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

create table companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users on delete cascade,
  name text not null,
  field text not null default '',
  city text not null default '',
  people text not null default '',
  founded text not null default '',
  about text not null default '',
  color text not null,
  mark smallint not null,
  unique (owner_id, name)
);

-- Зарплата в тысячах тенге
create table vacancies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  title text not null,
  salary_from int not null check (salary_from > 0),
  salary_to int not null check (salary_to >= salary_from),
  city text not null,
  format text not null check (format in ('remote', 'hybrid', 'office')),
  level text not null check (level in ('junior', 'middle', 'senior', 'lead')),
  stack text[] not null,
  about text not null,
  tasks text[] not null default '{}',
  needs text[] not null default '{}',
  search text not null,
  posted_at timestamptz not null default now(),
  closed_at timestamptz
);
create index vacancies_open on vacancies (posted_at desc) where closed_at is null;
create index vacancies_company on vacancies (company_id);
create index vacancies_stack on vacancies using gin (stack) where closed_at is null;
create index vacancies_search on vacancies using gin (search gin_trgm_ops) where closed_at is null;

create table resumes (
  user_id uuid primary key references users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Резюме копируется в отклик: поздние правки не меняют то, что уже отправлено
create table applications (
  id uuid primary key default gen_random_uuid(),
  vacancy_id uuid not null references vacancies on delete cascade,
  user_id uuid not null references users on delete cascade,
  resume jsonb not null,
  status text not null default 'sent' check (status in ('sent', 'viewed', 'interview', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vacancy_id, user_id)
);
create index applications_user on applications (user_id, created_at desc);
