import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthForm } from '@/components/AuthForm';
import { safeNext } from '@/lib/client';
import { getUser } from '@/lib/server';

export const metadata: Metadata = { title: 'Вход' };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const target = safeNext(Array.isArray(next) ? next[0] : next);
  if (await getUser()) redirect(target);
  return <main className="login"><AuthForm next={target} /><span className="login-word" aria-hidden>Mogg Work</span></main>;
}
