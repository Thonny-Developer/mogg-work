'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IoBookmark, IoCheckmark } from 'react-icons/io5';

import { send } from '@/lib/client';
import { SALARY_STEPS } from '@/lib/dict';
import type { FilterState } from '@/lib/filters';

/** Сохраняет текущие фильтры. О новых подходящих вакансиях придёт письмо. */
export function SaveSearch({ f }: { f: FilterState }) {
  const key = JSON.stringify(f);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (saved === key) {
    return <p className="save-note pop" role="status"><IoCheckmark aria-hidden /> Поиск сохранён. <Link href="/saved" className="link">Сохранённое</Link></p>;
  }
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await send('POST', '/me/searches', { q: f.q.trim(), stack: f.stacks, min: f.step ? SALARY_STEPS[f.step] : 0, remote: f.remote });
      setSaved(key);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <button type="button" className="link save-search" disabled={busy} onClick={save}>
        <IoBookmark aria-hidden /> Сохранить поиск и получать новые вакансии на почту
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
