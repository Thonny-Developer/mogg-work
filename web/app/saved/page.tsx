import type { Metadata } from 'next';
import Link from 'next/link';

import { SavedSearches } from '@/components/SavedSearches';
import { Disc, Empty, Split, VacancyRow } from '@/components/ui';
import { vacanciesWord } from '@/lib/format';
import { load } from '@/lib/server';
import type { SavedSearch, VacancyBrief } from '@/lib/types';

export const metadata: Metadata = { title: 'Сохранённое' };

export default async function SavedPage() {
  const [favorites, searches] = await Promise.all([
    load<{ items: VacancyBrief[] }>('/me/favorites', '/saved'),
    load<{ items: SavedSearch[] }>('/me/searches', '/saved'),
  ]);
  const n = favorites.items.length;
  return (
    <Split
      aside={
        <div className="stack-l">
          <div>
            <h1 className="big">{n}</h1>
            <p><strong>{vacanciesWord(n)} в избранном</strong></p>
          </div>
          <section>
            <h2>Сохранённые поиски</h2>
            <SavedSearches initial={searches.items} />
          </section>
        </div>
      }
    >
      {n ? (
        <>
          <h2>Избранное</h2>
          <div className="rows">
            {favorites.items.map((v) => (
              <VacancyRow key={v.id} vacancy={v} extra={v.closed ? <span className="row-note">{v.company.name}, вакансия закрыта</span> : undefined} />
            ))}
          </div>
        </>
      ) : (
        <Empty title="В избранном пусто" text="Нажмите «В избранное» на странице вакансии, чтобы вернуться к ней позже.">
          <Link href="/vacancies" className="pill pill-sky">Найти вакансию <Disc /></Link>
        </Empty>
      )}
    </Split>
  );
}
