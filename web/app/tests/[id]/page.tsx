import type { Metadata } from 'next';

import { QuizRunner } from '@/components/QuizRunner';
import { load } from '@/lib/server';
import type { QuizAttempt } from '@/lib/types';

export const metadata: Metadata = { title: 'Тест', robots: { index: false } };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const attempt = await load<QuizAttempt>(`/quiz-attempts/${encodeURIComponent(id)}`, `/tests/${id}`);
  return <QuizRunner initial={attempt} />;
}
