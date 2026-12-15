import type { Metadata } from 'next';

import { Applications } from '@/components/Applications';
import { load } from '@/lib/server';
import type { MyApplication } from '@/lib/types';

export const metadata: Metadata = { title: 'Мои отклики' };

export default async function ApplicationsPage() {
  const { items } = await load<{ items: MyApplication[] }>('/me/applications', '/applications');
  return <Applications items={items} />;
}
