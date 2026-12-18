import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AvatarPicker } from '@/components/AvatarPicker';
import { NotificationSettings } from '@/components/NotificationSettings';
import { TelegramSettings } from '@/components/TelegramSettings';
import { Split } from '@/components/ui';
import { getUser, load } from '@/lib/server';

export const metadata: Metadata = { title: 'Профиль' };

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect('/login?next=/account');
  const [notify, telegram] = await Promise.all([
    load<{ status: boolean; messages: boolean; searches: boolean }>('/me/notifications', '/account'),
    load<{ enabled: boolean; linked: boolean; username: string | null; public: boolean }>('/me/telegram', '/account'),
  ]);
  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>Профиль</h1>
          <AvatarPicker initial={user.avatar} name={user.email} />
          <p className="muted">Фото видят работодатели в откликах и в каталоге, а соискатели в переписке с вами.</p>
          <NotificationSettings initial={notify} />
          <TelegramSettings initial={telegram} />
        </div>
      }
    >
      <h2>Аккаунт</h2>
      <dl className="account">
        <div><dt>Почта</dt><dd className="break">{user.email}</dd></div>
      </dl>
      <div className="links account-links">
        <Link href="/resume" className="link">Резюме</Link>
        <Link href="/saved" className="link">Сохранённое</Link>
        <Link href="/tests" className="link">Тесты по языкам</Link>
        <Link href="/hire/templates" className="link">Шаблоны ответов</Link>
        {user.admin && <Link href="/admin" className="link">Модерация</Link>}
      </div>
    </Split>
  );
}
