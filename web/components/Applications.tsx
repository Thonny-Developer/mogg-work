'use client';

import Link from 'next/link';
import { type CSSProperties, useState } from 'react';

import { STATUS_ORDER, STATUSES } from '@/lib/dict';
import { ago, plural } from '@/lib/format';
import type { MyApplication, Status } from '@/lib/types';

import { Disc, Empty, Split, StatusLine, VacancyRow } from './ui';

export function Applications({ items }: { items: MyApplication[] }) {
  const [picked, setPicked] = useState<Status | null>(null);
  const count = (s: Status) => items.filter((a) => a.status === s).length;
  const max = Math.max(1, ...STATUS_ORDER.map(count));
  const list = picked ? items.filter((a) => a.status === picked) : items;

  return (
    <Split
      aside={
        <div className="stack-l">
          <div>
            <h1 className="big">{items.length}</h1>
            <p><strong>{plural(items.length, 'отклик', 'отклика', 'откликов')} отправлено</strong></p>
          </div>
          <div className="columns">
            {STATUS_ORDER.map((s, i) => {
              const n = count(s);
              return (
                <button key={s} className="column" aria-pressed={picked === s} aria-label={`${STATUSES[s]}: ${n}`} onClick={() => setPicked(picked === s ? null : s)}>
                  <span><i style={{ '--h': n / max, '--d': i } as CSSProperties} className={n ? '' : 'zero'}>{n}</i></span>
                  {STATUSES[s]}
                </button>
              );
            })}
          </div>
        </div>
      }
    >
      {items.length ? (
        <>
          <div className="head">
            <h2>{picked ? STATUSES[picked] : 'Все отклики'}</h2>
            {picked && <button className="link" onClick={() => setPicked(null)}>Показать все</button>}
          </div>
          <div className="rows">
            {list.map((a) => (
              <VacancyRow
                key={a.id} vacancy={a.vacancy} href={`/chat/${a.id}`}
                extra={
                  <>
                    <span className="row-note">
                      {a.vacancy.company.name}{a.vacancy.closed && ', вакансия закрыта'}{a.invited && ', позвали вас сами'}
                      {a.unread > 0 && <b className="fresh">{a.unread} {plural(a.unread, 'новое', 'новых', 'новых')}</b>}
                    </span>
                    <StatusLine status={a.status} note={ago(a.at)} />
                  </>
                }
              />
            ))}
          </div>
          {!list.length && <Empty title="Здесь пусто" text="Откликов с таким статусом пока нет." />}
        </>
      ) : (
        <Empty title="Вы ещё не откликались" text="Найдите вакансию и отправьте резюме. Статус ответа появится здесь.">
          <Link href="/vacancies" className="pill pill-sky">Найти вакансию <Disc /></Link>
        </Empty>
      )}
    </Split>
  );
}
