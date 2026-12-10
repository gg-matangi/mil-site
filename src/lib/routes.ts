// The list of indexable routes, from the content collections (plan/10 §3). Used by the sitemap.
import { getChemistries, getMarkets, getPosts } from './content';

export type SiteRoute = { path: string; lastModified?: string };

const CORE = ['/', '/product/', '/market-application/', '/chemistries/', '/custom-synthesis/', '/research-and-development/', '/capability/', '/environment/', '/certificate/', '/about/', '/careers/', '/blog/', '/contact/', '/privacy-policy/', '/terms-of-use/'];

/** 51 landing pages + migrated posts. Not included: /contact/thank-you/ and the 404 page (noindex). */
export function indexableRoutes(): SiteRoute[] {
  return [
    ...CORE.map((path) => ({ path })),
    ...getMarkets().map((m) => ({ path: `/industry/${m.slug}/` })),
    ...getChemistries().map((c) => ({ path: `/chemistry/${c.slug}/` })),
    ...getPosts().map((p) => ({ path: `/blog/${p.slug}/`, lastModified: (p.updated ?? p.date).slice(0, 10) })),
  ];
}
