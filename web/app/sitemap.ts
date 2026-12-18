import type { MetadataRoute } from 'next';

import { publicApi, SITE } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await publicApi<{ vacancies: { id: string; at: number }[]; companies: { id: string }[] }>('/sitemap');
  return [
    { url: `${SITE}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE}/vacancies`, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${SITE}/salaries`, changeFrequency: 'weekly', priority: 0.7 },
    ...(data?.vacancies ?? []).map((v) => ({ url: `${SITE}/vacancies/${v.id}`, lastModified: new Date(v.at), priority: 0.8 })),
    ...(data?.companies ?? []).map((c) => ({ url: `${SITE}/companies/${c.id}`, priority: 0.5 })),
  ];
}
