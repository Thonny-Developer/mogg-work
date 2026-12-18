import '@fontsource-variable/onest/index.css';
import './globals.css';

import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { Nav } from '@/components/Nav';
import { getUser } from '@/lib/server';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  openGraph: { siteName: 'Mogg Work', locale: 'ru_RU', type: 'website' },
  title: { default: 'Mogg Work: работа по вашему стеку и зарплате', template: '%s · Mogg Work' },
  description: 'Вакансии в разработке, данных и дизайне. Фильтр по зарплате и стеку, отклик одним резюме и статус каждого ответа.',
};
export const viewport: Viewport = { themeColor: '#B2F7FE' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Nav user={await getUser()} />
        {children}
      </body>
    </html>
  );
}
