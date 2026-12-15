import { SALARY_STEPS } from './dict';

export type FilterState = { q: string; stacks: string[]; step: number; remote: boolean };

export function filterUrl(f: FilterState): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.stacks.length) p.set('stack', f.stacks.join(','));
  if (f.step) p.set('min', String(SALARY_STEPS[f.step]));
  if (f.remote) p.set('remote', '1');
  const s = p.toString();
  return s ? `/vacancies?${s}` : '/vacancies';
}
