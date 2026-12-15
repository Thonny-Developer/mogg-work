'use client';

import Link from 'next/link';
import { useState } from 'react';

import { SALARY_STEPS } from '@/lib/dict';
import { vacanciesWord } from '@/lib/format';

import { salaryLabel, SalaryFilter } from './SalaryFilter';
import { Disc } from './ui';

/** Первый экран сразу показывает, как работает поиск: двигаешь зарплату, меняется число вакансий */
export function Hero({ bars }: { bars: number[] }) {
  const [index, setIndex] = useState(0);
  const count = bars.slice(index).reduce((a, b) => a + b, 0);
  return (
    <section className="hero">
      <h1>Работа по&nbsp;вашему стеку и&nbsp;зарплате</h1>
      <div className="hero-line">
        <p className="hero-pay" aria-hidden>{salaryLabel(index)}</p>
        <Link href={index ? `/vacancies?min=${SALARY_STEPS[index]}` : '/vacancies'} className="pill">
          Показать {count} {vacanciesWord(count)} <Disc />
        </Link>
      </div>
      <SalaryFilter bars={bars} index={index} onChange={setIndex} />
    </section>
  );
}
