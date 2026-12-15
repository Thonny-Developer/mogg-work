import type { Format, Level } from '@/data/types';

export type VacancyForm = {
  company: string; title: string; from: string; to: string; city: string; format: Format; level: Level;
  stack: string[]; about: string; tasks: string; needs: string;
};

export type FormErrors = Partial<Record<keyof VacancyForm, string>>;

const MIN_SALARY = 85;

export function validate(f: VacancyForm): FormErrors {
  const e: FormErrors = {};
  const from = Number(f.from);
  const to = Number(f.to);
  if (f.company.trim().length < 2) e.company = 'Укажите название компании';
  if (f.title.trim().length < 3) e.title = 'Укажите должность, хотя бы три буквы';
  if (!from) e.from = 'Укажите сумму';
  else if (from < MIN_SALARY) e.from = `Не меньше ${MIN_SALARY} тыс.`;
  if (!to) e.to = 'Укажите сумму';
  else if (from && to < from) e.to = 'Меньше, чем «от»';
  if (f.city.trim().length < 2) e.city = 'Укажите город';
  if (!f.stack.length) e.stack = 'Выберите хотя бы одну технологию';
  if (f.about.trim().length < 20) e.about = 'Опишите работу подробнее, от 20 символов';
  for (const k of ['tasks', 'needs'] as const) {
    const items = lines(f[k]);
    if (items.length > 20) e[k] = 'Не больше 20 пунктов';
    else if (items.some((t) => t.length > 300)) e[k] = 'Каждый пункт не длиннее 300 символов';
  }
  return e;
}

export const lines = (text: string) => text.split('\n').map((s) => s.trim()).filter(Boolean);
