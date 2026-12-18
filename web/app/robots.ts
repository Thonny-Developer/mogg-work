import type { MetadataRoute } from 'next';

import { SITE } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Личные разделы: поисковику там делать нечего
      disallow: ['/api/', '/account', '/admin', '/applications', '/chat/', '/cv/', '/hire', '/login', '/resume', '/saved', '/unsubscribe'],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
