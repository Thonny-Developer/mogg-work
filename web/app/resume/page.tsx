import type { Metadata } from 'next';

import { ResumeEditor } from '@/components/ResumeEditor';
import { safeNext } from '@/lib/client';
import { EMPTY_RESUME } from '@/lib/dict';
import { load } from '@/lib/server';
import type { MyResume } from '@/lib/types';

export const metadata: Metadata = { title: 'Резюме' };

export default async function ResumePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { resume, open, shareId } = await load<MyResume>('/me/resume', '/resume');
  return <ResumeEditor initial={resume ?? EMPTY_RESUME} share={{ open, shareId }} next={typeof next === 'string' ? safeNext(next) : null} />;
}
