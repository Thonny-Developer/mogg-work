import type { Metadata } from 'next';

import { Unsubscribe } from '@/components/Unsubscribe';

export const metadata: Metadata = { title: 'Отписка от писем', robots: { index: false } };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string; k?: string }> }) {
  const { t = '', k = 'all' } = await searchParams;
  return <main className="login"><Unsubscribe t={String(t)} k={String(k)} /><span className="login-word" aria-hidden>Mogg Work</span></main>;
}
