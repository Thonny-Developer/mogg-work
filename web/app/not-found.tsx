import Link from 'next/link';

import { Disc } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="plain">
      <h1>Здесь ничего нет</h1>
      <p>Страница удалена или в адресе опечатка.</p>
      <Link href="/vacancies" className="pill">К вакансиям <Disc /></Link>
    </main>
  );
}
