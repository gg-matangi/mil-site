import { describe, expect, it } from 'vitest';
import { getChemistries, getChemistry, getMarkets, getPosts } from '@/lib/content';
import { breadcrumbs, chemistriesForMarket, marketTilesForChemistry, postsRelatedTo, relatedTilesForPost, siblingChemistries } from '@/lib/relations';

describe('internal linking', () => {
  it('market -> chemistries is the reverse of chemistry -> markets for every pair', () => {
    for (const market of getMarkets()) {
      const forward = chemistriesForMarket(market.slug).map((c) => c.slug);
      const reverse = getChemistries()
        .filter((c) => marketTilesForChemistry(c).some((t) => t.id === `market:${market.slug}`))
        .map((c) => c.slug);
      expect(forward).toEqual(reverse);
      expect(forward.length, market.slug).toBeGreaterThan(0);
    }
  });

  it('uses the markets listed on the chemistry page (plan/08 §2.3)', () => {
    const castor = getChemistry('castor-oil-ethoxylate')!;
    expect(marketTilesForChemistry(castor).map((t) => t.id)).toEqual(['market:agrochemicals', 'market:personal-and-home-care', 'market:textile', 'market:food-additives']);
    expect(chemistriesForMarket('lube-additives').map((c) => c.slug)).toEqual(['sorbitol-ethoxylate']);
  });

  it('siblings are from the same family, never the page itself, at most 4', () => {
    for (const c of getChemistries()) {
      const siblings = siblingChemistries(c);
      expect(siblings.length).toBeLessThanOrEqual(4);
      expect(siblings.every((s) => s.family === c.family && s.slug !== c.slug)).toBe(true);
    }
    expect(siblingChemistries(getChemistry('resin')!).map((c) => c.slug)).toEqual(['resin-ethoxylates']);
  });

  it('related posts and their tiles follow the front matter', () => {
    const post = getPosts().find((p) => p.slug === 'benefits-using-wetting-agents-pesticide-applications')!;
    expect(post.related).toContain('agrochemicals');
    expect(postsRelatedTo('agrochemicals').map((p) => p.slug)).toContain(post.slug);
    expect(relatedTilesForPost(post).map((t) => t.id)).toEqual(['market:agrochemicals']);
    expect(relatedTilesForPost({ related: ['does-not-exist'] })).toEqual([]);
    expect(postsRelatedTo('resin')).toEqual([]);
  });

  it('breadcrumbs are Home > Hub > Page', () => {
    const market = getMarkets()[0]!;
    expect(breadcrumbs.market(market).map((c) => c.label)).toEqual(['Home', 'Markets', 'Agro Chemicals']);
    expect(breadcrumbs.chemistry(getChemistry('phenoxyethanol')!).map((c) => c.href)).toEqual(['/', '/chemistries/', '/chemistry/phenoxyethanol/']);
    expect(breadcrumbs.company('Capability & Infrastructure', '/capability/').map((c) => c.label)).toEqual(['Home', 'Company', 'Capability & Infrastructure']);
    expect(breadcrumbs.post({ title: 'T', slug: 's' }).map((c) => c.label)).toEqual(['Home', 'Insights', 'T']);
  });
});
