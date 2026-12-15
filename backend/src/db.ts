import { readdir, readFile } from 'node:fs/promises';

import postgres from 'postgres';

export type Sql = postgres.Sql;

export const connect = (url: string): Sql =>
  postgres(url, { max: 10, idle_timeout: 60, connect_timeout: 10, onnotice: () => {} });

const DIR = new URL('../migrations/', import.meta.url);

/** Применяет новые файлы из migrations по порядку. Блокировка не даёт двум копиям сервера мешать друг другу. */
export async function migrate(sql: Sql): Promise<string[]> {
  const files = (await readdir(DIR)).filter((f) => f.endsWith('.sql')).sort();
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(727001)`;
    await tx`create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())`;
    const done = new Set((await tx<{ name: string }[]>`select name from migrations`).map((r) => r.name));
    const fresh = files.filter((f) => !done.has(f));
    for (const name of fresh) {
      await tx.unsafe(await readFile(new URL(name, DIR), 'utf8'));
      await tx`insert into migrations (name) values (${name})`;
    }
    return fresh;
  });
}
