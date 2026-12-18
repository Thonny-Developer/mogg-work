import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';

import { InviteForm } from '@/components/InviteForm';
import { PrintButton } from '@/components/PrintButton';
import { ReportButton } from '@/components/ReportButton';
import { ResumeSheet } from '@/components/ResumeSheet';
import { Split } from '@/components/ui';
import { ago } from '@/lib/format';
import { getUser, load } from '@/lib/server';
import type { Cv, ReplyTemplate } from '@/lib/types';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ print?: string }> };
const get = cache((id: string) => load<Cv>(`/cv/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { resume: r } = await get((await params).id);
  return { title: [r.name, r.position].filter(Boolean).join(', ') || 'Резюме', robots: { index: false } };
}

export default async function CvPage({ params, searchParams }: Props) {
  const [{ id }, { print }] = await Promise.all([params, searchParams]);
  const [cv, user] = await Promise.all([get(id), getUser()]);
  const templates = user && !cv.mine
    ? (await load<{ items: ReplyTemplate[] }>('/me/templates', `/cv/${id}`)).items.filter((t) => t.kind === 'interview')
    : [];
  const r = cv.resume;
  return (
    <Split
      aside={
        <div className="stack-l no-print">
          <div>
            <h1>{r.name || 'Резюме'}</h1>
            {r.position && <p className="pay">{r.position}</p>}
            <p className="muted">Обновлено {ago(cv.at)}</p>
          </div>
          <PrintButton auto={print === '1'} />
          {cv.mine && (
            <p className="muted">
              {cv.open ? 'Резюме открыто: его видят работодатели и все, у кого есть ссылка.' : 'Резюме скрыто, эту страницу видите только вы.'}{' '}
              <Link href="/resume" className="link">Изменить</Link>
            </p>
          )}
          {!cv.mine && user && <InviteForm cv={cv} templates={templates} />}
          {!cv.mine && user && cv.open && <ReportButton kind="resume" target={id} />}
          {!user && <Link href={`/login?next=/cv/${id}`} className="link">Войдите как работодатель, чтобы позвать кандидата</Link>}
        </div>
      }
    >
      <h2 className="no-print">Резюме</h2>
      <div className="cv"><ResumeSheet resume={r} avatar={cv.avatar} verified={cv.verified} telegram={cv.telegram} /></div>
    </Split>
  );
}
