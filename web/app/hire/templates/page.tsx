import type { Metadata } from 'next';

import { Templates } from '@/components/Templates';
import { load } from '@/lib/server';
import type { ReplyTemplate } from '@/lib/types';

export const metadata: Metadata = { title: 'Шаблоны ответов' };

export default async function TemplatesPage() {
  const { items } = await load<{ items: ReplyTemplate[] }>('/me/templates', '/hire/templates');
  return <Templates initial={items} />;
}
