import { OG_SIZE, ogImage } from '@/lib/og';
import { salaryRange } from '@/lib/format';
import { publicApi } from '@/lib/site';
import type { Vacancy } from '@/lib/types';

export const alt = 'Вакансия на Mogg Work';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const v = await publicApi<Vacancy>(`/vacancies/${encodeURIComponent((await params).id)}`);
  if (!v) return ogImage({ title: 'Вакансия не найдена' });
  return ogImage({ title: v.title, accent: salaryRange(v.from, v.to), footer: `${v.company.name}, ${v.city}`, tags: v.stack });
}
