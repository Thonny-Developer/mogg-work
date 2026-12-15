import 'server-only';

import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import type { User } from './types';

const API = process.env.API_URL ?? 'http://localhost:4000';

async function request(path: string) {
  return fetch(`${API}/api${path}`, {
    headers: { cookie: (await cookies()).toString() },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
}

/** Чтение API при рендере. `back` — куда вернуться после входа, если страница личная. */
export async function load<T>(path: string, back = '/'): Promise<T> {
  const res = await request(path);
  if (res.status === 401) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (res.status === 404 || res.status === 400) notFound();
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

/** Шапка должна открыться, даже если API недоступен */
export const getUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has('mogg_session')) return null;
  try {
    const res = await request('/auth/me');
    return res.ok ? ((await res.json()) as { user: User | null }).user : null;
  } catch {
    return null;
  }
});
