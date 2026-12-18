import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';

import { Split } from '@/components/ui';
import { LEVELS, STACKS } from '@/lib/dict';
import { groupDigits, plural, vacanciesWord } from '@/lib/format';
import { load } from '@/lib/server';
import type { Level } from '@/lib/types';

type Props = { searchParams: Promise<{ stack?: string }> };
type LevelRow = { level: Level; n: number; low: number; mid: number; high: number };
type StackRow = { name: string; level: Level; n: number; mid: number };

const ORDER: Level[] = ['junior', 'middle', 'senior', 'lead'];

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { stack } = await searchParams;
  const known = STACKS.find((s) => s === stack);
  return {
    title: known ? `Зарплаты: ${known}` : 'Зарплаты в IT',
    description: `Сколько платят ${known ? `в ${known}` : 'разработчикам'} на уровнях Junior, Middle, Senior и Lead. Считаем по вилкам вакансий за год.`,
    alternates: { canonical: known ? `/salaries?stack=${encodeURIComponent(known)}` : '/salaries' },
  };
}

export default async function SalariesPage({ searchParams }: Props) {
  const { stack } = await searchParams;
  const known = STACKS.find((s) => s === stack);
  const data = await load<{ levels: LevelRow[]; stacks: StackRow[] }>(`/salaries${known ? `?stack=${encodeURIComponent(known)}` : ''}`);
  const levels = ORDER.map((l) => data.levels.find((r) => r.level === l)).filter((r): r is LevelRow => !!r);
  const top = Math.max(1, ...levels.map((r) => r.high)) * 1.05;

  const byStack = new Map<string, Partial<Record<Level, StackRow>>>();
  for (const r of data.stacks) byStack.set(r.name, { ...byStack.get(r.name), [r.level]: r });
  const table = [...byStack.entries()]
    .map(([name, cells]) => ({ name, cells, n: Object.values(cells).reduce((s, c) => s + (c?.n ?? 0), 0) }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>Зарплаты в IT</h1>
          <p className="muted">
            Считаем по вилкам вакансий за последний год, суммы в тысячах тенге в месяц до вычета налогов. Полоса показывает, сколько платит
            середина рынка: четверть вакансий предлагает меньше, четверть больше. Метка на полосе — медиана.
          </p>
          <nav className="chips" aria-label="Технология">
            <Link href="/salaries" className={known ? 'chip chip-link' : 'chip chip-link chip-on'}>Все</Link>
            {STACKS.map((s) => (
              <Link key={s} href={`/salaries?stack=${encodeURIComponent(s)}`} className={known === s ? 'chip chip-link chip-on' : 'chip chip-link'}>{s}</Link>
            ))}
          </nav>
        </div>
      }
    >
      <h2>{known ?? 'Все технологии'}</h2>
      {levels.length ? (
        <ul className="salary-levels">
          {levels.map((r) => (
            <li key={r.level}>
              <div className="salary-head">
                <strong>{LEVELS[r.level]}</strong>
                <span>{groupDigits(r.low)}–{groupDigits(r.high)} тыс. ₸, медиана {groupDigits(r.mid)}</span>
              </div>
              <div className="salary-bar" aria-hidden
                style={{ '--from': `${(r.low / top) * 100}%`, '--to': `${(r.high / top) * 100}%`, '--mid': `${(r.mid / top) * 100}%` } as CSSProperties}>
                <i />
              </div>
              <small className="muted">
                {r.n} {vacanciesWord(r.n)}{r.n < 3 && ', данных мало'} ·{' '}
                <Link href={`/vacancies?${new URLSearchParams({ ...(known && { stack: known }) })}`} className="inline">Смотреть вакансии</Link>
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="apply-text">По {known} за год вакансий не было</p>
      )}

      <h2 className="salary-table-title">Медиана по технологиям</h2>
      <div className="salary-table-wrap">
        <table className="salary-table">
          <thead>
            <tr><th scope="col">Технология</th>{ORDER.map((l) => <th key={l} scope="col">{LEVELS[l]}</th>)}</tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.name}>
                <th scope="row"><Link href={`/salaries?stack=${encodeURIComponent(row.name)}`}>{row.name}</Link></th>
                {ORDER.map((l) => {
                  const c = row.cells[l];
                  return <td key={l} title={c ? `${c.n} ${plural(c.n, 'вакансия', 'вакансии', 'вакансий')}` : undefined}>{c ? groupDigits(c.mid) : '—'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Split>
  );
}
