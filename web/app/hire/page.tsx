import type { Metadata } from 'next';
import Link from 'next/link';
import { IoAdd } from 'react-icons/io5';

import { Disc, Empty, Split, VacancyRow } from '@/components/ui';
import { plural, vacanciesWord } from '@/lib/format';
import { load } from '@/lib/server';
import type { MyVacancy } from '@/lib/types';

export const metadata: Metadata = { title: 'Найм' };

export default async function Hire() {
  const { items } = await load<{ items: MyVacancy[] }>('/me/vacancies', '/hire');
  const fresh = items.reduce((n, v) => n + v.fresh, 0);
  return (
    <Split
      aside={
        <div className="stack-l">
          <div>
            <h1 className="big">{items.length}</h1>
            <p><strong>{vacanciesWord(items.length)} у вас в публикации</strong></p>
            {fresh > 0 && <p className="muted">{fresh} {plural(fresh, 'новый отклик', 'новых отклика', 'новых откликов')}</p>}
          </div>
          <Link href="/hire/new" className="pill">Новая вакансия <Disc><IoAdd /></Disc></Link>
          <div className="links">
            <Link href="/hire/candidates" className="link">Найти кандидатов</Link>
            <Link href="/hire/templates" className="link">Шаблоны ответов</Link>
            <Link href="/hire/company" className="link">Профиль компании</Link>
          </div>
        </div>
      }
    >
      {items.length ? (
        <>
          <h2>Опубликованы</h2>
          <div className="rows">
            {items.map((v) => (
              <VacancyRow
                key={v.id} vacancy={v} href={`/hire/${v.id}`}
                extra={
                  <span className="row-note">
                    {v.views} {plural(v.views, 'просмотр', 'просмотра', 'просмотров')}, {v.applications} {plural(v.applications, 'отклик', 'отклика', 'откликов')}
                    {v.fresh > 0 && <b className="fresh">{v.fresh} {plural(v.fresh, 'новый', 'новых', 'новых')}</b>}
                    {v.unread > 0 && <b className="fresh">{v.unread} {plural(v.unread, 'сообщение', 'сообщения', 'сообщений')}</b>}
                  </span>
                }
              />
            ))}
          </div>
        </>
      ) : (
        <Empty title="Вакансий пока нет" text="Укажите должность, вилку и стек. После публикации вакансия сразу появится в поиске." />
      )}
    </Split>
  );
}
