import type { Metadata } from 'next';
import { cache } from 'react';

import { CompanyReviews } from '@/components/CompanyReviews';
import { Empty, Mark, Split, VacancyRow } from '@/components/ui';
import { vacanciesWord } from '@/lib/format';
import { getUser, load } from '@/lib/server';
import type { Company, CompanyReviews as Reviews, VacancyPage } from '@/lib/types';

type Props = { params: Promise<{ id: string }> };
const get = cache((id: string) => load<Company>(`/companies/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await get((await params).id);
  return { title: c.name, description: c.about || c.field, alternates: { canonical: `/companies/${c.id}` } };
}

export default async function CompanyPage({ params }: Props) {
  const c = await get((await params).id);
  const [open, reviews, user] = await Promise.all([
    load<VacancyPage>(`/vacancies?company=${c.id}&limit=300`),
    load<Reviews>(`/companies/${c.id}/reviews`),
    getUser(),
  ]);
  const facts = [[c.people, 'человек'], [c.founded, 'основана'], [c.city, 'офис']].filter(([v]) => v);
  return (
    <Split
      aside={
        <div className="stack-l">
          <Mark company={c} size={96} dark />
          <div><h1>{c.name}</h1>{c.field && <p className="muted field-name">{c.field}</p>}</div>
          {c.about && <p>{c.about}</p>}
          <dl className="cells">{facts.map(([v, k]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      }
    >
      {open.total ? (
        <>
          <h2>{open.total} {vacanciesWord(open.total)}</h2>
          <div className="rows">{open.items.map((v) => <VacancyRow key={v.id} vacancy={v} />)}</div>
        </>
      ) : (
        <Empty title="Открытых вакансий нет" text="Загляните позже или поищите похожие в поиске." />
      )}
      <CompanyReviews company={c.id} initial={reviews} signedIn={!!user} />
    </Split>
  );
}
