'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IoClose } from 'react-icons/io5';

import { send } from '@/lib/client';
import { SALARY_STEPS } from '@/lib/dict';
import { filterUrl } from '@/lib/filters';
import { groupDigits, plural } from '@/lib/format';
import type { SavedSearch } from '@/lib/types';

const describe = (s: SavedSearch) =>
  [s.q && `«${s.q}»`, s.stack.join(', '), s.min > 0 && `от ${groupDigits(s.min)} тыс. ₸`, s.remote && 'удалённо']
    .filter(Boolean)
    .join(' · ');

const url = (s: SavedSearch) => filterUrl({ q: s.q, stacks: s.stack, step: Math.max(0, SALARY_STEPS.indexOf(s.min)), remote: s.remote });

export function SavedSearches({ initial }: { initial: SavedSearch[] }) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState('');
  const remove = async (id: string) => {
    setError('');
    try {
      await send('DELETE', `/me/searches/${id}`);
      setItems((list) => list.filter((s) => s.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (!items.length) {
    return <p className="muted">Выберите фильтры в поиске и нажмите «Сохранить поиск». Новые подходящие вакансии придут на почту.</p>;
  }
  return (
    <>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ul className="searches">
        {items.map((s) => (
          <li key={s.id}>
            <Link href={url(s)}>
              <strong>{describe(s)}</strong>
              <small>{s.fresh ? `${s.fresh} ${plural(s.fresh, 'новая вакансия', 'новые вакансии', 'новых вакансий')} с момента сохранения` : 'Новых вакансий пока нет'}</small>
            </Link>
            <button aria-label={`Удалить поиск ${describe(s)}`} onClick={() => remove(s.id)}><IoClose /></button>
          </li>
        ))}
      </ul>
    </>
  );
}
