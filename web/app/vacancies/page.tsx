import type { Metadata } from 'next';
import Link from 'next/link';

import { Filters } from '@/components/Filters';
import { Empty, Split, VacancyRow } from '@/components/ui';
import { SALARY_STEPS, STACKS } from '@/lib/dict';
import { filterUrl } from '@/lib/filters';
import { vacanciesWord } from '@/lib/format';
import { getUser, load } from '@/lib/server';
import type { VacancyPage } from '@/lib/types';

export const metadata: Metadata = { title: 'Вакансии' };

const PAGE = 24;
type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function Vacancies({ searchParams }: { searchParams: Promise<Search> }) {
  const p = await searchParams;
  // Адрес может прийти любым, поэтому лишнее отбрасываем
  const state = {
    q: one(p.q).slice(0, 100),
    stacks: one(p.stack).split(',').filter((s) => STACKS.includes(s)),
    step: Math.max(0, SALARY_STEPS.indexOf(Number(one(p.min)))),
    remote: one(p.remote) === '1',
  };
  const limit = Math.min(300, Math.max(PAGE, Number(one(p.limit)) || PAGE));
  const url = filterUrl(state);
  const query = new URLSearchParams(url.split('?')[1]);
  query.set('limit', String(limit));
  const [page, user] = await Promise.all([load<VacancyPage>(`/vacancies?${query}`), getUser()]);

  return (
    <Split aside={<><h1 className="sr">Поиск вакансий</h1><Filters initial={state} bars={page.histogram} signedIn={!!user} />{user && <Link href="/saved" className="link">Избранное и сохранённые поиски</Link>}</>}>
      <h2 aria-live="polite">{page.total} {vacanciesWord(page.total)}</h2>
      <div className="rows">
        {page.items.map((v) => <VacancyRow key={v.id} vacancy={v} />)}
      </div>
      {!page.total && <Empty title="Ничего не нашлось" text="Снизьте зарплату или уберите часть фильтров." />}
      {page.total > page.items.length && limit < 300 && (
        <Link className="pill pill-sky more" scroll={false} href={`${url}${url.includes('?') ? '&' : '?'}limit=${limit + PAGE}`}>
          Показать ещё
        </Link>
      )}
    </Split>
  );
}
