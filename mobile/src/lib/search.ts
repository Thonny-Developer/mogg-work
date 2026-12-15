import { SEED_COMPANY_NAMES } from '@/data/companyNames';
import type { Vacancy } from '@/data/types';

export type Filters = { query: string; stacks: string[]; minSalary: number; remote: boolean };

/** Ступени фильтра зарплаты, тысячи тенге. Первая означает «любая». */
export const SALARY_STEP = 200;
export const SALARY_STEPS = Array.from({ length: 12 }, (_, i) => 200 + i * SALARY_STEP);

export const bucketOf = (salary: number) =>
  Math.max(0, Math.min(SALARY_STEPS.length - 1, Math.floor((salary - SALARY_STEPS[0]) / SALARY_STEP)));

export function matchCount(vacancy: Vacancy, skills: string[]): number {
  let n = 0;
  for (const s of vacancy.stack) if (skills.includes(s)) n++;
  return n;
}

/** Всё, кроме зарплаты: по этому набору строится гистограмма */
export function filterBase(list: Vacancy[], f: Omit<Filters, 'minSalary'>, ownName: string): Vacancy[] {
  const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((v) => {
    if (f.remote && v.format !== 'remote') return false;
    if (f.stacks.length && !matchCount(v, f.stacks)) return false;
    if (!words.length) return true;
    const company = SEED_COMPANY_NAMES[v.companyId] ?? ownName;
    const text = `${v.title} ${company} ${v.city} ${v.stack.join(' ')}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Подходит, если верх вилки не ниже запрошенной суммы */
export const filterSalary = (list: Vacancy[], min: number) => (min ? list.filter((v) => v.to >= min) : list);

/** Больше совпадений по стеку выше, при равенстве свежие выше */
export function sortByMatch(list: Vacancy[], skills: string[]): Vacancy[] {
  return [...list].sort((a, b) => matchCount(b, skills) - matchCount(a, skills) || b.postedAt - a.postedAt);
}

export function histogram(list: Vacancy[]): number[] {
  const bars = new Array<number>(SALARY_STEPS.length).fill(0);
  for (const v of list) bars[bucketOf(v.to)]++;
  return bars;
}
