import type { Metadata } from 'next';

import { ResumeEditor } from '@/components/ResumeEditor';
import { safeNext } from '@/lib/client';
import { EMPTY_RESUME } from '@/lib/dict';
import { getUser, load } from '@/lib/server';
import type { MyResume } from '@/lib/types';

export const metadata: Metadata = { title: 'Резюме' };

export default async function ResumePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const [{ resume, open, shareId, verified, telegram }, user] = await Promise.all([load<MyResume>('/me/resume', '/resume'), getUser()]);
  return <ResumeEditor initial={resume ?? EMPTY_RESUME} avatar={user?.avatar ?? null} share={{ open, shareId }} verified={verified ?? []} telegram={telegram ?? null} next={typeof next === 'string' ? safeNext(next) : null} />;
}
