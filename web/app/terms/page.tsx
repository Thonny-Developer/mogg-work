import type { Metadata } from 'next';

import { Legal } from '@/components/Legal';

export const metadata: Metadata = { title: 'Пользовательское соглашение' };

export default function Page() {
  return <Legal name="terms" />;
}
