'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { IoCloseCircle, IoSearch } from 'react-icons/io5';

import { STACKS } from '@/lib/dict';
import { type FilterState, filterUrl } from '@/lib/filters';

import { salaryLabel, SalaryFilter } from './SalaryFilter';
import { SaveSearch } from './SaveSearch';

/** Состояние фильтров живёт в адресе: ссылкой можно поделиться, кнопка «Назад» работает */
export function Filters({ initial, bars, signedIn }: { initial: FilterState; bars: number[]; signedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState(initial);
  const sent = useRef(filterUrl(initial));

  // Адрес сменился не отсюда: ссылка, «Назад»
  const incoming = filterUrl(initial);
  useEffect(() => {
    if (incoming !== sent.current) {
      sent.current = incoming;
      setF(initial);
    }
  }, [incoming, initial]);

  const url = filterUrl(f);
  useEffect(() => {
    if (url === sent.current) return;
    const t = setTimeout(() => {
      sent.current = url;
      start(() => router.replace(url, { scroll: false }));
    }, 160);
    return () => clearTimeout(t);
  }, [url, router]);

  const patch = (p: Partial<FilterState>) => setF((x) => ({ ...x, ...p }));
  const toggle = (s: string) =>
    patch({ stacks: f.stacks.includes(s) ? f.stacks.filter((x) => x !== s) : [...f.stacks, s] });

  return (
    <form className="filters" role="search" data-pending={pending || undefined} onSubmit={(e) => e.preventDefault()}>
      <label className="search">
        <IoSearch aria-hidden />
        <input
          type="text" inputMode="search" value={f.q} maxLength={100} placeholder="Должность, компания, город" aria-label="Поиск вакансий"
          onChange={(e) => patch({ q: e.target.value })}
        />
        {f.q && <button type="button" aria-label="Очистить поиск" onClick={() => patch({ q: '' })}><IoCloseCircle /></button>}
      </label>
      <p className="pay" aria-hidden>{salaryLabel(f.step)}</p>
      <SalaryFilter bars={bars} index={f.step} onChange={(step) => patch({ step })} />
      <div className="chips">
        <Chip label="Удалённо" on={f.remote} onClick={() => patch({ remote: !f.remote })} />
        {STACKS.map((s) => <Chip key={s} label={s} on={f.stacks.includes(s)} onClick={() => toggle(s)} />)}
      </div>
      {url !== '/vacancies' && (
        <button type="button" className="link" onClick={() => setF({ q: '', stacks: [], step: 0, remote: false })}>Сбросить фильтры</button>
      )}
      {signedIn && url !== '/vacancies' && <SaveSearch f={f} />}
    </form>
  );
}

export const Chip = ({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) => (
  <button type="button" className={on ? 'chip chip-on' : 'chip'} aria-pressed={on} onClick={onClick}>{label}</button>
);
