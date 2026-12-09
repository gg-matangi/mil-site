import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import {
  blogSchema,
  chemistrySchema,
  formatIssues,
  marketSchema,
  pageSchema,
  splitFrontMatter,
  tilesSchema,
} from '@/lib/content-schemas';

const fixtures = path.resolve(__dirname, '..', 'fixtures');
const load = (rel: string) => parseYaml(splitFrontMatter(fs.readFileSync(path.join(fixtures, rel), 'utf8')).yaml);

describe('content schemas', () => {
  it('accepts the valid market fixture and applies defaults', () => {
    const m = marketSchema.parse(load('content/markets/agrochemicals.mdx'));
    expect(m.applications[0]?.aliasIds).toEqual(['emulsifiers-agro-chemicals-and-surfactants']);
    expect(m.formulationTables[0]?.rows[0]?.[1]).toBe('Matcrop QZP 150 : Matcrop QZP 270');
    expect(m.placeholders).toEqual([]);
  });

  it('keeps chemical names with digits, hyphens, colons and quotes intact (YAML edge cases)', () => {
    const c = chemistrySchema.parse(load('content/chemistries/castor-oil-ethoxylate.mdx'));
    expect(c.variants.map((v) => v.name)).toEqual([
      'Castor oil ethoxylate 38',
      '2-Phenoxyethanol',
      'PEG-40 Hydrogenated Castor Oil: grade A',
    ]);
    expect(c.benefits[0]?.text).toBe('Forms stable emulsions: oil and water.');
    expect(c.faqs[0]?.a).toContain('"quote"');
  });

  it('accepts page and blog fixtures', () => {
    const p = pageSchema.parse(load('content/pages/about.mdx'));
    expect(p.sections.mission?.text).toContain('colon');
    expect(p.noindex).toBe(false);
    const b = blogSchema.parse(load('content/blog/sample-post.mdx'));
    expect(b.title).toBe('Sample post: wetting agents');
  });

  it('accepts the tiles fixture', () => {
    const t = tilesSchema.parse(JSON.parse(fs.readFileSync(path.join(fixtures, 'content/boards/tiles.json'), 'utf8')));
    expect(t.tiles[0]?.featured).toBe(false);
  });

  it('rejects the invalid chemistry with field paths', () => {
    const res = chemistrySchema.safeParse(load('content-invalid/chemistries/broken-chemistry.mdx'));
    expect(res.success).toBe(false);
    if (!res.success) {
      const issues = formatIssues(res.error).join('\n');
      expect(issues).toContain('family');
      expect(issues).toContain('markets.1');
      expect(issues).toContain('seo.title');
    }
  });

  it('rejects unknown keys (typos) instead of ignoring them', () => {
    const data = { ...load('content/markets/agrochemicals.mdx'), oneLinner: 'typo' };
    expect(marketSchema.safeParse(data).success).toBe(false);
  });

  it('rejects meta descriptions longer than 160 characters', () => {
    const data = load('content/pages/about.mdx');
    data.seo.description = 'x'.repeat(161);
    expect(pageSchema.safeParse(data).success).toBe(false);
  });

  it('throws on a file without a front matter fence', () => {
    expect(() => splitFrontMatter('slug: x\n')).toThrow(/front matter/);
  });
});
