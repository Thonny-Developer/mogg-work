import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { VacancyForm } from '@/components/VacancyForm';
import { load } from '@/lib/server';
import type { Vacancy } from '@/lib/types';

export const metadata: Metadata = { title: 'Правка вакансии' };

export default async function EditVacancy({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await load<Vacancy>(`/vacancies/${encodeURIComponent(id)}`, `/hire/${encodeURIComponent(id)}/edit`);
  if (!v.mine || v.closed) notFound();
  return (
    <VacancyForm
      editId={v.id}
      initial={{
        company: v.company.name, city: v.city, title: v.title, from: String(v.from), to: String(v.to), format: v.format,
        level: v.level, stack: v.stack, about: v.about, tasks: v.tasks.join('\n'), needs: v.needs.join('\n'),
      }}
    />
  );
}
