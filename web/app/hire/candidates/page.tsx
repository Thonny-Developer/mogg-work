import type { Metadata } from 'next';
import Link from 'next/link';
import { IoArrowForward, IoSearch } from 'react-icons/io5';

import { Avatar } from '@/components/Avatar';
import { Empty, Skill, Split } from '@/components/ui';
import { COMMON_LANGUAGES, levelShort, STACKS } from '@/lib/dict';
import { ago, groupDigits, plural } from '@/lib/format';
import { load } from '@/lib/server';
import type { Candidate } from '@/lib/types';

export const metadata: Metadata = { title: 'Кандидаты' };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Фильтры живут в адресе и работают без скриптов: чипы это ссылки */
export default async function Candidates({ searchParams }: { searchParams: Promise<Search> }) {
  const p = await searchParams;
  const q = one(p.q).slice(0, 100);
  const stacks = one(p.stack).split(',').filter((s) => STACKS.includes(s));
  const lang = COMMON_LANGUAGES.includes(one(p.lang)) ? one(p.lang) : '';
  const href = (next: string[], nextLang = lang) => {
    const u = new URLSearchParams();
    if (q) u.set('q', q);
    if (next.length) u.set('stack', next.join(','));
    if (nextLang) u.set('lang', nextLang);
    const s = u.toString();
    return s ? `/hire/candidates?${s}` : '/hire/candidates';
  };
  const query = new URLSearchParams({ q, stack: stacks.join(','), lang });
  const { items } = await load<{ items: Candidate[] }>(`/candidates?${query}`, '/hire/candidates');

  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>Кандидаты</h1>
          <form className="search" role="search" action="/hire/candidates">
            <IoSearch aria-hidden />
            <input type="text" name="q" defaultValue={q} maxLength={100} placeholder="Имя, должность, город" aria-label="Поиск кандидатов" />
            {stacks.length > 0 && <input type="hidden" name="stack" value={stacks.join(',')} />}
            {lang && <input type="hidden" name="lang" value={lang} />}
          </form>
          <div className="chips">
            {STACKS.map((s) => {
              const on = stacks.includes(s);
              return (
                <Link key={s} href={href(on ? stacks.filter((x) => x !== s) : [...stacks, s])} className={on ? 'chip chip-on' : 'chip'} aria-pressed={on} scroll={false}>
                  {s}
                </Link>
              );
            })}
          </div>
          <div className="chips" aria-label="Язык">
            {COMMON_LANGUAGES.map((l) => (
              <Link key={l} href={href(stacks, lang === l ? '' : l)} className={lang === l ? 'chip chip-on' : 'chip'} aria-pressed={lang === l} scroll={false}>
                {l}
              </Link>
            ))}
          </div>
          {(q || lang || stacks.length > 0) && <Link href="/hire/candidates" className="link">Сбросить фильтры</Link>}
          <Link href="/hire" className="link">К вакансиям</Link>
        </div>
      }
    >
      <h2 aria-live="polite">{items.length} {plural(items.length, 'открытое резюме', 'открытых резюме', 'открытых резюме')}</h2>
      {items.length ? (
        <ul className="people">
          {items.map((c) => (
            <li key={c.id}>
              <Link href={`/cv/${c.id}`} className="person">
                <Avatar src={c.avatar} name={c.name} size={56} />
                <span className="row-body">
                  <strong>{c.name}</strong>
                  <span className="row-note">
                    {[c.position, c.city, c.salary && `от ${groupDigits(Number(c.salary))} тыс. ₸`].filter(Boolean).join(', ')}
                  </span>
                  {c.languages.length > 0 && (
                    <span className="row-note">{c.languages.map((l) => `${l.name} ${levelShort(l.level)}`).join(', ')}</span>
                  )}
                  {c.skills.length > 0 && <ul className="tags">{c.skills.map((s) => <Skill key={s} name={s} matched={stacks.includes(s)} />)}</ul>}
                  <span className="row-note">Обновлено {ago(c.at)}</span>
                </span>
                <IoArrowForward aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Никого не нашлось" text="Уберите часть фильтров. Здесь только те, кто сам открыл резюме для работодателей." />
      )}
    </Split>
  );
}
