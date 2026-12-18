import type { Metadata } from 'next';

import { Chat, type Mode } from '@/components/Chat';
import { load } from '@/lib/server';
import type { ReplyTemplate, Thread } from '@/lib/types';

export const metadata: Metadata = { title: 'Переписка' };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ do?: string }> };

export default async function ChatPage({ params, searchParams }: Props) {
  const [{ id }, { do: action }] = await Promise.all([params, searchParams]);
  const back = `/chat/${encodeURIComponent(id)}`;
  const thread = await load<Thread>(`/applications/${encodeURIComponent(id)}/thread`, back);
  const templates = thread.role === 'employer' ? (await load<{ items: ReplyTemplate[] }>('/me/templates', back)).items : [];
  const start: Mode = action === 'interview' || action === 'reject' ? action : 'message';
  return <Chat initial={thread} templates={templates} start={start} />;
}
