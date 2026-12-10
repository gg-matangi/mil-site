import type { MetadataRoute } from 'next';
import { indexableRoutes } from '@/lib/routes';
import { absoluteUrl } from '@/lib/site-url';

export const dynamic = 'force-static';

/** sitemap.xml: exactly the indexable routes, generated at build time. */
export default function sitemap(): MetadataRoute.Sitemap {
  const buildDate = new Date().toISOString().slice(0, 10);
  return indexableRoutes().map((route) => ({ url: absoluteUrl(route.path), lastModified: route.lastModified ?? buildDate }));
}
