import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { ModerationList } from '@/components/ModerationList';
import { Split } from '@/components/ui';
import { getUser, load } from '@/lib/server';
import type { ModerationStats, ReportItem } from '@/lib/types';

export const metadata: Metadata = { title: 'Модерация', robots: { index: false } };

export default async function AdminPage() {
  const user = await getUser();
  if (!user) redirect('/login?next=/admin');
  if (!user.admin) notFound();
  const { items, stats } = await load<{ items: ReportItem[]; stats: ModerationStats }>('/admin/reports', '/admin');
  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>Модерация</h1>
          <dl className="account">
            <div><dt>Жалоб ждут решения</dt><dd>{stats.reports}</dd></div>
            <div><dt>Открытых вакансий</dt><dd>{stats.vacancies}</dd></div>
            <div><dt>Пользователей</dt><dd>{stats.users}</dd></div>
            <div><dt>Откликов</dt><dd>{stats.applications}</dd></div>
          </dl>
          <p className="muted">Снять: вакансия закроется, резюме скроется из каталога. Заблокировать: человек выйдет со всех устройств и больше не войдёт.</p>
        </div>
      }
    >
      <h2>Жалобы</h2>
      <ModerationList initial={items} />
    </Split>
  );
}
