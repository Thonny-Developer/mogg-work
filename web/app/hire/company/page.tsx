import type { Metadata } from 'next';
import Link from 'next/link';

import { CompanyEditor } from '@/components/CompanyEditor';
import { Disc, Empty, Mark, Split } from '@/components/ui';
import { load } from '@/lib/server';
import type { MyCompany } from '@/lib/types';

export const metadata: Metadata = { title: 'Профиль компании' };

export default async function CompanyPage() {
  const { items } = await load<{ items: MyCompany[] }>('/me/companies', '/hire/company');
  return (
    <Split
      scroll
      aside={
        <div className="stack-l">
          <h1>Профиль компании</h1>
          <p className="muted">Соискатели видят его на странице компании и рядом с каждой вакансией. Компания появляется, когда вы публикуете вакансию от её имени.</p>
          {items.length > 0 ? items.map((c) => <CompanyEditor key={c.id} initial={c} />) : (
            <Link href="/hire/new" className="pill">Опубликовать вакансию <Disc /></Link>
          )}
          <Link href="/hire" className="link">К вакансиям</Link>
        </div>
      }
    >
      {items.length ? (
        <>
          <h2>Как видят соискатели</h2>
          <div className="rows">
            {items.map((c) => (
              <Link key={c.id} href={`/companies/${c.id}`} className="row">
                <Mark company={c} />
                <span className="row-body"><strong>{c.name}</strong><span className="row-note">{[c.field, c.city].filter(Boolean).join(', ') || 'Сведения не заполнены'}</span></span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <Empty title="Компании пока нет" text="Она создастся вместе с первой вакансией." />
      )}
    </Split>
  );
}
