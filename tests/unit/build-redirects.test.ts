import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../scripts/lib/csv.mjs';
import { buildRedirects, escapeSource, MAX_RULES, oldPath, PATTERN_RULES } from '../../scripts/lib/redirects.mjs';

const row = (old_url: string, new_url: string, type = '301', implementation = 'static', seed_type = 'legacy') => ({ old_url, new_url, type, implementation, seed_type, rationale: '', seed_source: '' });
const site = { builtRoutes: new Set(['/', '/product/', '/custom-synthesis/', '/chemistry/peg/', '/blog/']), migratedPosts: new Set(['migrated-post']) };
const H = 'https://www.matangiindustries.com';

describe('redirect builder', () => {
  it('reads the path of an old URL whatever its host or scheme', () => {
    expect(oldPath('http://matangiindustries.com/about.html')).toBe('/about.html');
    expect(oldPath(`${H}/industry/%25industry-types%25/97884-2/`)).toBe('/industry/%25industry-types%25/97884-2/');
    expect(oldPath(`${H}`)).toBe('/');
  });

  it('escapes characters that are special in Next.js sources', () => {
    expect(escapeSource('/a(b)/c+d/')).toBe('/a\\(b\\)/c\\+d/');
    expect(escapeSource('/6-Nitro_Benzoxazolone.htm')).toBe('/6-Nitro_Benzoxazolone.htm');
  });

  it('emits exact rules first, grouped rules next, blog fallbacks, then the four pattern rules', () => {
    const { rules, stats, problems } = buildRedirects(
      [
        row(`${H}/specialty-chemicals/`, '/custom-synthesis/'),
        row(`${H}/products/peg-400/`, '/chemistry/peg/'),
        row(`${H}/products/peg-600/`, '/chemistry/peg/'),
        row(`${H}/products/odd-one/`, '/product/'),
        row(`${H}/products/whatever/`, '/product/', '301', 'pattern:/products/*'),
        row(`${H}/blog/migrated-post`, '/blog/migrated-post/', 'keep', 'host-trailing-slash', 'post'),
        row(`${H}/blog/old-post`, '/blog/old-post/', 'keep', 'host-trailing-slash', 'post'),
        row(`${H}/wp-content/`, '', '404', 'none'),
        row(`${H}/about/`, '/about/', 'keep', 'none', 'page'),
      ],
      site,
    );
    expect(problems).toEqual([]);
    expect(rules.map((r) => r.source)).toEqual(['/products/odd-one/', '/specialty-chemicals/', '/products/:slug(peg-400|peg-600)/', '/blog/old-post/', ...PATTERN_RULES.map((p) => p.source)]);
    expect(rules.find((r) => r.source === '/specialty-chemicals/')).toEqual({ source: '/specialty-chemicals/', destination: '/custom-synthesis/', statusCode: 301 });
    expect(rules.find((r) => r.source === '/blog/old-post/')).toEqual({ source: '/blog/old-post/', destination: '/blog/', statusCode: 302 });
    expect(stats).toMatchObject({ exactRules: 2, groupedRules: 1, blogFallbackRules: 1, patternRules: 4, rowsKeep: 3, rows404: 1 });
  });

  it('drops a rule whose source is a page that exists (phase-2 product pages)', () => {
    const { rules, skipped } = buildRedirects([row(`${H}/chemistry/peg/`, '/chemistries/')], site);
    expect(skipped).toEqual(['/chemistry/peg/']);
    expect(rules).toHaveLength(PATTERN_RULES.length);
  });

  it('reports chains, loops and conflicting destinations', () => {
    const { problems } = buildRedirects(
      [row(`${H}/a/`, '/b/'), row(`${H}/b/`, '/custom-synthesis/'), row(`${H}/c/`, '/product/'), row(`http://matangiindustries.com/c/`, '/custom-synthesis/')],
      site,
    );
    expect(problems.some((p) => p.startsWith('Chain: /a/'))).toBe(true);
    expect(problems.some((p) => p.startsWith('Two destinations for /c/'))).toBe(true);
  });

  it('splits very large groups so no source pattern exceeds the length limit', () => {
    const many = Array.from({ length: 400 }, (_, i) => row(`${H}/synonyms/some-long-synonym-name-number-${i}/`, '/chemistry/peg/'));
    const { rules, problems } = buildRedirects(many, site);
    const grouped = rules.filter((r) => r.source.startsWith('/synonyms/:slug('));
    expect(problems).toEqual([]);
    expect(grouped.length).toBeGreaterThan(1);
    expect(Math.max(...grouped.map((r) => r.source.length))).toBeLessThan(3200);
    expect(grouped.reduce((n, r) => n + r.source.split('|').length, 0)).toBe(400);
  });
});

describe('the real redirect map', () => {
  const rows = parseCsv(fs.readFileSync(path.resolve(__dirname, '..', '..', 'content', 'redirects', 'redirect-map.csv'), 'utf8'));
  const result = buildRedirects(rows, { builtRoutes: new Set(['/blog/benefits-using-wetting-agents-pesticide-applications/']), migratedPosts: new Set(['benefits-using-wetting-agents-pesticide-applications']) });

  it('has 2,485 rows, no chains and no conflicts', () => {
    expect(rows).toHaveLength(2485);
    expect(result.problems).toEqual([]);
    expect(result.stats.rowsStatic).toBe(1691);
    expect(result.stats.rowsPattern).toBe(622);
    expect(result.stats.rowsKeep).toBe(167);
    expect(result.stats.rows404).toBe(5);
  });

  it('fits the rule limit and keeps the 404 fix: /specialty-chemicals/ -> /custom-synthesis/ (301)', () => {
    expect(result.rules.length).toBeLessThanOrEqual(MAX_RULES);
    expect(result.rules).toContainEqual({ source: '/specialty-chemicals/', destination: '/custom-synthesis/', statusCode: 301 });
    expect(result.stats.blogFallbackRules).toBe(117);
  });

  it('never redirects to the home page except from the two old index pages', () => {
    const toHome = rows.filter((r) => r.type === '301' && r.new_url === '/').map((r) => oldPath(r.old_url ?? ''));
    expect(toHome.every((p) => /^\/index\.html?$/.test(String(p)))).toBe(true);
  });
});
