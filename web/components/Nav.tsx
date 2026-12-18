'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IoBriefcase, IoDocumentText, IoPaperPlane, IoSearch } from 'react-icons/io5';

import { send } from '@/lib/client';
import type { User } from '@/lib/types';

import { Avatar } from './Avatar';

const ITEMS = [
  { href: '/vacancies', label: 'Вакансии', icon: IoSearch, also: '/companies' },
  { href: '/applications', label: 'Отклики', icon: IoPaperPlane },
  { href: '/resume', label: 'Резюме', icon: IoDocumentText },
  { href: '/hire', label: 'Найм', icon: IoBriefcase },
];

export function Nav({ user }: { user: User | null }) {
  const path = usePathname();
  return (
    <header className="top">
      <Link href="/" className="logo">Mogg Work</Link>
      <nav className="tabs" aria-label="Разделы">
        {ITEMS.map(({ href, label, icon: Icon, also }) => {
          const on = path.startsWith(href) || (also && path.startsWith(also));
          return (
            <Link key={href} href={href} className={on ? 'tab tab-on' : 'tab'} aria-current={on ? 'page' : undefined}>
              <Icon aria-hidden /> {label}
            </Link>
          );
        })}
      </nav>
      {user ? (
        <div className="who">
          <Link href="/account" className="me" title="Профиль">
            <Avatar src={user.avatar} name={user.email} size={36} />
            <span>{user.email}</span>
          </Link>
          <button
            className="link"
            onClick={async () => {
              await send('POST', '/auth/logout').catch(() => {});
              // Полная загрузка стирает из памяти всё, что относилось к аккаунту
              window.location.href = '/';
            }}
          >
            Выйти
          </button>
        </div>
      ) : (
        <div className="who"><Link href={`/login?next=${encodeURIComponent(path === '/login' ? '/' : path)}`} className="link">Войти</Link></div>
      )}
    </header>
  );
}
