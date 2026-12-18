import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';

import { Applicants } from '@/components/Applicants';
import { Disc, Empty, FlyingMark, Mark, Split } from '@/components/ui';
import { STATUS_ORDER, STATUSES } from '@/lib/dict';
import { plural, salaryRange } from '@/lib/format';
import { load } from '@/lib/server';
import type { Applicant, VacancyBrief } from '@/lib/types';

export const metadata: Metadata = { title: 'Отклики на вакансию' };

export default async function HirePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { vacancy: v, items, views } = await load<{ vacancy: VacancyBrief; items: Applicant[]; views: { total: number; days: number[] } }>(
    `/me/vacancies/${encodeURIComponent(id)}/applications`, `/hire/${encodeURIComponent(id)}`,
  );
  const peak = Math.max(1, ...views.days);
  const week = views.days.slice(-7).reduce((a, b) => a + b, 0);
  const conversion = views.total ? Math.round((items.filter((a) => !a.invited).length / views.total) * 100) : 0;
  return (
    <Split
      aside={
        <div className="stack-l">
          <FlyingMark id={v.id}><Mark company={v.company} size={72} dark /></FlyingMark>
          <div><h1>{v.title}</h1><p className="pay">{salaryRange(v.from, v.to)}</p></div>
          <section className="stats" aria-label="Статистика вакансии">
            <dl className="cells">
              <div><dt>{plural(views.total, 'просмотр', 'просмотра', 'просмотров')}</dt><dd>{views.total}</dd></div>
              <div><dt>{plural(items.length, 'отклик', 'отклика', 'откликов')}</dt><dd>{items.length}</dd></div>
              <div><dt>откликаются</dt><dd>{conversion}%</dd></div>
            </dl>
            <div className="views">
              <p className="muted">Просмотры за 14 дней, за неделю {week}</p>
              <div className="bars" role="img" aria-label={`Просмотры по дням: ${views.days.join(', ')}`}>
                {views.days.map((n, i) => (
                  <span key={i} className={n ? 'bar' : 'bar bar-off'} title={`${n}`}><i style={{ '--h': n / peak, '--d': i } as CSSProperties} /></span>
                ))}
              </div>
            </div>
            <ul className="funnel">
              {STATUS_ORDER.map((st) => {
                const n = items.filter((a) => a.status === st).length;
                return <li key={st}><span>{STATUSES[st]}</span><b>{n}</b><i style={{ '--w': items.length ? n / items.length : 0 } as CSSProperties} /></li>;
              })}
            </ul>
          </section>
          <Link href={`/vacancies/${v.id}`} className="pill pill-white">Открыть вакансию <Disc /></Link>
          <div className="links">
            <Link href={`/hire/${v.id}/edit`} className="link">Изменить вакансию</Link>
            <Link href="/hire" className="link">Все ваши вакансии</Link>
          </div>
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
