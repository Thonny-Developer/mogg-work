import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AvatarPicker } from '@/components/AvatarPicker';
import { Split } from '@/components/ui';
import { getUser } from '@/lib/server';

export const metadata: Metadata = { title: 'Профиль' };

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect('/login?next=/account');
  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>Профиль</h1>
          <AvatarPicker initial={user.avatar} name={user.email} />
          <p className="muted">Фото видят работодатели в откликах и в каталоге, а соискатели в переписке с вами.</p>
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
        <Link href="/hire/templates" className="link">Шаблоны ответов</Link>
      </div>
    </Split>
  );
}
