// Build-time internal linking (plan/04 §5.4-5.5): markets <-> chemistries, family siblings,
// related posts, and the breadcrumb trail of every route. All data comes from content files.
import { getChemistries, getMarkets, getNavigation, getPosts, getTile, getTiles, type LoadedPost } from './content';
import type { Chemistry, Market, TileData } from './content-schemas';

export type Crumb = { label: string; href: string };

/** Chemistries whose page lists this market under "Applications Across Industries". */
export function chemistriesForMarket(marketSlug: string): Chemistry[] {
  return getChemistries().filter((c) => (c.markets as string[]).includes(marketSlug));
}

export function chemistryTilesForMarket(marketSlug: string): TileData[] {
  return chemistriesForMarket(marketSlug).map((c) => getTile(`chemistry:${c.slug}`));
}

/** Market tiles of a chemistry, in market order. */
export function marketTilesForChemistry(chemistry: Chemistry): TileData[] {
  const wanted = new Set<string>(chemistry.markets);
  return getMarkets()
    .filter((m) => wanted.has(m.slug))
    .map((m) => getTile(`market:${m.slug}`));
}

/** Other members of the same family (max 4), nearest numbers first. */
export function siblingChemistries(chemistry: Chemistry, max = 4): Chemistry[] {
  return getChemistries()
    .filter((c) => c.family === chemistry.family && c.slug !== chemistry.slug)
    .sort((a, b) => Math.abs(a.number - chemistry.number) - Math.abs(b.number - chemistry.number) || a.number - b.number)
    .slice(0, max);
}

const stripKind = (ref: string) => ref.replace(/^(market|chemistry):/, '');

/** Posts whose front matter `related` names this market or chemistry slug (max 3, newest first). */
export function postsRelatedTo(slug: string, max = 3): LoadedPost[] {
  return getPosts()
    .filter((p) => p.related.map(stripKind).includes(slug))
    .slice(0, max);
}

/** Market and chemistry tiles a post points to. Unknown slugs are ignored. */
export function relatedTilesForPost(post: { related: string[] }): TileData[] {
  const tiles = getTiles();
  const out: TileData[] = [];
  for (const ref of post.related) {
    const slug = stripKind(ref);
    const tile = tiles.find((t) => t.id === `market:${slug}`) ?? tiles.find((t) => t.id === `chemistry:${slug}`);
    if (tile && !out.includes(tile)) out.push(tile);
  }
  return out;
}

const HOME: Crumb = { label: 'Home', href: '/' };

/** Home › Hub › Page for every non-home route. */
export const breadcrumbs = {
  products: (): Crumb[] => [HOME, { label: 'Products', href: '/product/' }],
  marketsHub: (): Crumb[] => [HOME, { label: getNavigation().hubs.markets!.label, href: '/market-application/' }],
  chemistriesHub: (): Crumb[] => [HOME, { label: getNavigation().hubs.chemistries!.label, href: '/chemistries/' }],
  market: (m: Market): Crumb[] => [...breadcrumbs.marketsHub(), { label: m.title, href: `/industry/${m.slug}/` }],
  chemistry: (c: Chemistry): Crumb[] => [...breadcrumbs.chemistriesHub(), { label: c.title, href: `/chemistry/${c.slug}/` }],
  company: (label: string, href: string): Crumb[] => [HOME, { label: getNavigation().hubs.company!.label, href: getNavigation().hubs.company!.href }, { label, href }],
  top: (label: string, href: string): Crumb[] => [HOME, { label, href }],
  insights: (): Crumb[] => [HOME, { label: getNavigation().hubs.insights!.label, href: '/blog/' }],
  post: (p: { title: string; slug: string }): Crumb[] => [...breadcrumbs.insights(), { label: p.title, href: `/blog/${p.slug}/` }],
  contactChild: (label: string, href: string): Crumb[] => [HOME, { label: 'Contact', href: '/contact/' }, { label, href }],
};
