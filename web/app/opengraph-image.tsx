import { OG_SIZE, ogImage } from '@/lib/og';

export const alt = 'Mogg Work: работа по вашему стеку и зарплате';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogImage({ title: 'Работа по вашему стеку и зарплате', footer: 'Вакансии в IT по Казахстану', tags: ['React', 'Go', 'Python'] });
}
