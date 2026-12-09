// Validates every content file with the zod schemas in src/lib/content-schemas.ts.
// Usage: node scripts/validate-content.mjs [--dir content] [--check-built]
//   --check-built: also require every tile href to exist in the current build (.next), task M4-07.
// Exit 0 = valid. Exit 1 = prints "<file>: <field>: <message>" for every problem.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import {
  collectionSchemas,
  dataSchemas,
  formatIssues,
  splitFrontMatter,
} from '../src/lib/content-schemas.ts';

const siteRoot = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const dirArg = args.includes('--dir') ? args[args.indexOf('--dir') + 1] : 'content';
const dir = path.resolve(siteRoot, dirArg);
const isRealContent = dir === path.join(siteRoot, 'content');
const rel = (f) => path.relative(siteRoot, f).split(path.sep).join('/');

const problems = [];
let checked = 0;
const loaded = { pages: [], markets: [], chemistries: [], blog: [] };
const data = {};

if (!fs.existsSync(dir)) {
  console.error(`validate-content: directory not found: ${rel(dir)}`);
  process.exit(1);
}

for (const [collection, schema] of Object.entries(collectionSchemas)) {
  const cdir = path.join(dir, collection);
  if (!fs.existsSync(cdir)) continue;
  for (const name of fs.readdirSync(cdir).sort()) {
    if (!name.endsWith('.mdx')) continue;
    const file = path.join(cdir, name);
    checked++;
    try {
      const { yaml } = splitFrontMatter(fs.readFileSync(file, 'utf8'));
      const parsed = schema.safeParse(parseYaml(yaml));
      if (!parsed.success) {
        for (const issue of formatIssues(parsed.error)) problems.push(`${rel(file)}: ${issue}`);
        continue;
      }
      if (parsed.data.slug !== name.replace(/\.mdx$/, '')) {
        problems.push(`${rel(file)}: slug: must equal the file name ("${name.replace(/\.mdx$/, '')}")`);
      }
      loaded[collection].push(parsed.data);
    } catch (e) {
      problems.push(`${rel(file)}: (front matter): ${e.message.split('\n')[0]}`);
    }
  }
}

for (const [name, schema] of Object.entries(dataSchemas)) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) continue;
  checked++;
  try {
    const parsed = schema.safeParse(JSON.parse(fs.readFileSync(file, 'utf8')));
    if (!parsed.success) for (const issue of formatIssues(parsed.error)) problems.push(`${rel(file)}: ${issue}`);
    else data[name] = parsed.data;
  } catch (e) {
    problems.push(`${rel(file)}: (json): ${e.message}`);
  }
}

// ---- cross-file rules (only meaningful for the real content folder) ----------------------------
if (isRealContent && problems.length === 0) {
  const marketSlugs = new Set(loaded.markets.map((m) => m.slug));
  const chemSlugs = new Set(loaded.chemistries.map((c) => c.slug));
  const numbers = new Map();
  for (const item of [...loaded.markets, ...loaded.chemistries]) {
    if (numbers.has(item.number)) problems.push(`content: tile number ${item.number} used by both "${numbers.get(item.number)}" and "${item.slug}"`);
    numbers.set(item.number, item.slug);
  }
  for (const m of loaded.markets) {
    const ids = new Set();
    for (const a of m.applications) {
      for (const id of [a.id, ...a.aliasIds]) {
        if (ids.has(id)) problems.push(`content/markets/${m.slug}.mdx: applications: duplicate anchor id "${id}"`);
        ids.add(id);
      }
    }
  }
  for (const p of loaded.blog) {
    for (const r of p.related) {
      const [kind, slug] = r.includes(':') ? r.split(':') : ['', r];
      const ok = kind === 'market' ? marketSlugs.has(slug) : kind === 'chemistry' ? chemSlugs.has(slug) : marketSlugs.has(slug) || chemSlugs.has(slug);
      if (!ok && loaded.markets.length && loaded.chemistries.length) problems.push(`content/blog/${p.slug}.mdx: related: unknown market/chemistry "${r}"`);
    }
  }

  const tiles = data['boards/tiles.json']?.tiles;
  if (tiles) {
    const ids = new Set();
    for (const t of tiles) {
      if (ids.has(t.id)) problems.push(`content/boards/tiles.json: tiles: duplicate id "${t.id}"`);
      ids.add(t.id);
    }
    // Final-shape checks apply once all content exists (M4-07): 8 + 28 + 8 + 2 tiles.
    if (loaded.markets.length === 8 && loaded.chemistries.length === 28) {
      const count = (k) => tiles.filter((t) => t.kind === k).length;
      const want = { market: 8, chemistry: 28, family: 8, service: 2 };
      for (const [k, n] of Object.entries(want)) {
        if (count(k) !== n) problems.push(`content/boards/tiles.json: tiles: expected ${n} "${k}" tiles, found ${count(k)}`);
      }
      for (const t of tiles.filter((x) => x.kind === 'chemistry')) {
        const slug = t.id.replace(/^chemistry:/, '');
        const c = loaded.chemistries.find((x) => x.slug === slug);
        if (!c) problems.push(`content/boards/tiles.json: tile "${t.id}" has no content/chemistries/${slug}.mdx`);
        else {
          if (t.description !== c.subtitle) problems.push(`content/boards/tiles.json: tile "${t.id}": description must equal the chemistry subtitle`);
          if (t.title !== c.title || t.symbol !== c.symbol || t.number !== c.number) problems.push(`content/boards/tiles.json: tile "${t.id}": title/symbol/number differ from content/chemistries/${slug}.mdx`);
        }
      }
      for (const t of tiles.filter((x) => x.kind === 'market')) {
        const slug = t.id.replace(/^market:/, '');
        const m = loaded.markets.find((x) => x.slug === slug);
        if (!m) problems.push(`content/boards/tiles.json: tile "${t.id}" has no content/markets/${slug}.mdx`);
        else if (t.title !== m.title || t.symbol !== m.symbol || t.number !== m.number || t.hue !== m.hue || t.description !== m.oneLiner) problems.push(`content/boards/tiles.json: tile "${t.id}": fields differ from content/markets/${slug}.mdx`);
      }
      // Every tile href must resolve to a route that exists in content (and in the build, when present).
      const routes = new Set(['/', '/product/', '/market-application/', '/chemistries/', '/custom-synthesis/', '/contact/']);
      for (const m of loaded.markets) routes.add(`/industry/${m.slug}/`);
      for (const c of loaded.chemistries) routes.add(`/chemistry/${c.slug}/`);
      let built = null;
      if (args.includes('--check-built')) try {
        const { hasBuiltHtml, appDir } = await import('./lib/built-html.mjs');
        if (!fs.existsSync(appDir)) throw new Error('no build');
        built = hasBuiltHtml;
      } catch {
        problems.push('content/boards/tiles.json: --check-built needs a build (run npm run build first)');
      }
      for (const t of tiles) {
        const route = t.href.split('#')[0];
        if (!routes.has(route)) problems.push(`content/boards/tiles.json: tile "${t.id}": href ${t.href} is not a known route`);
        else if (built && !built(route)) problems.push(`content/boards/tiles.json: tile "${t.id}": href ${t.href} was not built`);
      }
    }
  }
}

if (problems.length) {
  console.error(`validate-content: ${problems.length} problem(s) in ${rel(dir)}`);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log(`validate-content: ${checked} file(s) valid in ${rel(dir) || '.'}`);
