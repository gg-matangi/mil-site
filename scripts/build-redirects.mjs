// content/redirects/redirect-map.csv -> src/generated/redirects.json (read by next.config.ts).
// GENERATED OUTPUT: edit the CSV, never the JSON. Runs in `prebuild`.
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from './lib/csv.mjs';
import { buildRedirects, MAX_RULES } from './lib/redirects.mjs';

const siteRoot = path.resolve(import.meta.dirname, '..');
const mapFile = path.join(siteRoot, 'content', 'redirects', 'redirect-map.csv');
if (!fs.existsSync(mapFile)) {
  console.error('build-redirects: content/redirects/redirect-map.csv is missing');
  process.exit(1);
}
const slugs = (dir) => {
  const full = path.join(siteRoot, 'content', dir);
  return fs.existsSync(full) ? fs.readdirSync(full).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')) : [];
};
// Routes that exist on the new site: a redirect whose source is one of them is dropped.
const builtRoutes = new Set([
  '/', '/product/', '/market-application/', '/chemistries/', '/custom-synthesis/', '/research-and-development/', '/capability/',
  '/environment/', '/certificate/', '/about/', '/careers/', '/blog/', '/contact/', '/contact/thank-you/', '/privacy-policy/', '/terms-of-use/',
  ...slugs('markets').map((s) => `/industry/${s}/`),
  ...slugs('chemistries').map((s) => `/chemistry/${s}/`),
  ...slugs('blog').map((s) => `/blog/${s}/`),
  ...slugs('products').map((s) => `/products/${s}/`), // phase 2
]);
const rows = parseCsv(fs.readFileSync(mapFile, 'utf8'));
const { rules, problems, skipped, stats } = buildRedirects(rows, { builtRoutes, migratedPosts: new Set(slugs('blog')) });

const out = path.join(siteRoot, 'src', 'generated', 'redirects.json');
const json = JSON.stringify(rules, null, 1) + '\n';
fs.mkdirSync(path.dirname(out), { recursive: true });
if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== json) fs.writeFileSync(out, json);

console.log(
  `build-redirects: ${rows.length} mapped URLs -> ${stats.totalRules} rules (${stats.exactRules} exact, ${stats.groupedRules} grouped covering ${stats.rowsStatic - stats.exactRules} URLs, ${stats.blogFallbackRules} temporary blog 302, ${stats.patternRules} pattern); ${stats.rowsKeep} kept, ${stats.rows404} left as 404${skipped.length ? `, ${skipped.length} skipped (page exists)` : ''}`,
);
if (stats.blogFallbackRules) console.log(`build-redirects: ${stats.blogFallbackRules} blog posts are not migrated yet: their old addresses forward to /blog/ with a temporary 302 (removed automatically when the post file exists)`);
if (rules.length > MAX_RULES) problems.push(`${rules.length} rules exceed the limit of ${MAX_RULES}: move the overflow to Vercel Bulk Redirects (see DECISIONS.md)`);
if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
  process.exit(1);
}
