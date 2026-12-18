import Link from 'next/link';
import type { CSSProperties } from 'react';

import { Hero } from '@/components/Hero';
import { Disc, StatusLine, VacancyRow } from '@/components/ui';
import { STATUS_ORDER } from '@/lib/dict';
import { load } from '@/lib/server';
import type { VacancyPage } from '@/lib/types';

const STEPS = {
  sent: 'Резюме ушло. Правки в нём больше не меняют этот отклик.',
  viewed: 'Работодатель открыл ваше резюме.',
  interview: 'Вас зовут поговорить.',
  rejected: 'Не подошло. Ответ виден сразу, гадать не нужно.',
};

export default async function Home() {
  const [page, stacks] = await Promise.all([
    load<VacancyPage>('/vacancies?limit=8'),
    load<{ items: { name: string; count: number; top: number }[] }>('/stacks'),
  ]);
  return (
    <main className="home">
      <Hero bars={page.histogram} />

      <section className="sheet home-sheet">
        <svg className="notch notch-top" viewBox="0 0 112 12" aria-hidden><path d="M0 0H112V1C90 1 78 12 56 12S22 1 0 1Z" /></svg>
        <div className="head">
          <h2>Свежие вакансии</h2>
          <Link href="/vacancies" className="link">Все {page.total}</Link>
        </div>
        <div className="rows-2">{page.items.map((v) => <VacancyRow key={v.id} vacancy={v} />)}</div>

        <div className="head stacks-title">
          <h2>Что ищут компании</h2>
          <Link href="/salaries" className="link">Зарплаты по стеку</Link>
        </div>
        <ul className="stacks">
          {stacks.items.map((s) => (
            <li key={s.name}>
              <Link href={`/vacancies?stack=${encodeURIComponent(s.name)}`}>
                {s.name}<sup aria-label={`вакансий: ${s.count}`}>{s.count}</sup>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="follow">
        <h2>Видно, что стало с&nbsp;каждым откликом</h2>
        <ol className="steps">
          {STATUS_ORDER.map((s, i) => (
            <li key={s} style={{ '--i': i } as CSSProperties}>
              <div className={`step step-${s}`}><StatusLine status={s} /></div>
              <p>{STEPS[s]}</p>
            </li>
          ))}
        </ol>
        <div className="two">
          <Link href="/resume" className="pill">Собрать резюме <Disc /></Link>
          <Link href="/hire/new" className="pill pill-white">Разместить вакансию <Disc /></Link>
        </div>
      </section>
      <footer className="foot">
        <span aria-hidden>Mogg Work</span>
        <p>Компании и вакансии на сайте вымышленные: это демонстрация.</p>
        <nav aria-label="Документы">
          <Link href="/privacy" className="link">Политика конфиденциальности</Link>
          <Link href="/terms" className="link">Пользовательское соглашение</Link>
        </nav>
      </footer>
    </main>
  );
}
