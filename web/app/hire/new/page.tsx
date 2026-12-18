import type { Metadata } from 'next';

import { VacancyForm } from '@/components/VacancyForm';
import { blankVacancy } from '@/lib/vacancyDraft';
import { load } from '@/lib/server';
import type { MyVacancy } from '@/lib/types';

export const metadata: Metadata = { title: 'Новая вакансия' };

export default async function NewVacancy() {
  const { items } = await load<{ items: MyVacancy[] }>('/me/vacancies', '/hire/new');
  const last = items.reduce<MyVacancy | null>((a, b) => (!a || b.postedAt > a.postedAt ? b : a), null);
  return <VacancyForm initial={blankVacancy(last?.company.name ?? '', last?.city ?? '')} />;
}
