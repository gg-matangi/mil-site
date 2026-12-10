import type { MetadataRoute } from 'next';
import { isNonProductionDeployment, SITE_URL } from '@/lib/site-url';

export const dynamic = 'force-static';

/**
 * robots.txt. Production: everything crawlable except the form endpoint (assets are not blocked).
 * Vercel preview and development deployments: nothing is crawlable (they also send
 * "X-Robots-Tag: noindex, nofollow", see next.config.ts).
 */
export default function robots(): MetadataRoute.Robots {
  if (isNonProductionDeployment()) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: '/api/' }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
