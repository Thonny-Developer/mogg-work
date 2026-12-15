import type { Metadata } from 'next';
import Link from 'next/link';

import { Applicants } from '@/components/Applicants';
import { Disc, Empty, FlyingMark, Mark, Split } from '@/components/ui';
import { plural, salaryRange } from '@/lib/format';
import { load } from '@/lib/server';
import type { Applicant, VacancyBrief } from '@/lib/types';

export const metadata: Metadata = { title: 'Отклики на вакансию' };

export default async function HirePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { vacancy: v, items } = await load<{ vacancy: VacancyBrief; items: Applicant[] }>(
    `/me/vacancies/${encodeURIComponent(id)}/applications`, `/hire/${encodeURIComponent(id)}`,
  );
  return (
    <Split
      aside={
        <div className="stack-l">
          <FlyingMark id={v.id}><Mark company={v.company} size={72} dark /></FlyingMark>
          <div><h1>{v.title}</h1><p className="pay">{salaryRange(v.from, v.to)}</p></div>
          <Link href={`/vacancies/${v.id}`} className="pill pill-white">Открыть вакансию <Disc /></Link>
          <Link href="/hire" className="link">Все ваши вакансии</Link>
        </div>
      }
    >
      {items.length ? (
        <><h2>{items.length} {plural(items.length, 'отклик', 'отклика', 'откликов')}</h2><Applicants initial={items} /></>
      ) : (
        <Empty title="Откликов пока нет" text="Как только кто-то отправит резюме, оно появится здесь." />
      )}
    </Split>
  );
}
