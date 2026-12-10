// Checks every row of content/redirects/redirect-map.csv against the production build.
//   1. Static: every destination is a prerendered page, every #fragment exists as an id on it,
//      no destination is itself redirected (chains), rule count within the limit.
//   2. Live (next start on port 8788, started here if it is not running): every old path answers
//      with the status and Location the map says; kept pages answer 200; the platform paths
//      (/wp-admin, /wp-content, /cdn-cgi) are never redirected to a page.
// Writes reports/redirects.json. Exit 1 on any failure.
// --base=https://host  tests a deployed site instead of a local server (needs a local build of the
//                      same commit for the static part; writes reports/redirects-remote.json).
import fs from 'node:fs';
import path from 'node:path';
import { hasBuiltHtml, readBuiltHtml } from './lib/built-html.mjs';
import { parseCsv } from './lib/csv.mjs';
import { MAX_RULES, oldPath } from './lib/redirects.mjs';
import { ensureServer, siteRoot } from './lib/server.mjs';

const rows = parseCsv(fs.readFileSync(path.join(siteRoot, 'content', 'redirects', 'redirect-map.csv'), 'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src', 'generated', 'redirects.json'), 'utf8'));
const blogDir = path.join(siteRoot, 'content', 'blog');
const migrated = new Set(fs.existsSync(blogDir) ? fs.readdirSync(blogDir).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/.mdx$/, '')) : []);
/** A destination that is a blog post whose file does not exist yet (waiting for the WordPress export). */
const pendingPost = (dest) => dest.startsWith('/blog/') && dest.split('/').length === 4 && dest.endsWith('/') && !migrated.has(dest.slice(6, -1));
const failures = [];
const fail = (kind, detail) => failures.push({ kind, ...detail });

// ---- 1. static ------------------------------------------------------------------------------------
const redirecting = rows.filter((r) => r.type === '301');
const sources = new Set(redirecting.map((r) => oldPath(r.old_url)));
const idCache = new Map();
const idsOf = (route) => {
  if (!idCache.has(route)) idCache.set(route, new Set([...readBuiltHtml(route).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  return idCache.get(route);
};
const destinations = new Set(redirecting.map((r) => r.new_url).filter((d) => !pendingPost(d)));
for (const destination of destinations) {
  const [route, fragment] = destination.split('#');
  if (!hasBuiltHtml(route)) fail('destination-not-built', { destination });
  else if (fragment && !idsOf(route).has(fragment)) fail('fragment-missing', { destination });
  if (sources.has(route)) fail('chain', { destination });
}
// The pattern rule puts the raw old application slug into the fragment: each one must exist as an id.
for (const r of redirecting.filter((x) => x.implementation.startsWith('pattern:/industry/'))) {
  const [, , market, application] = oldPath(r.old_url).split('/');
  const route = `/industry/${market}/`;
  if (!hasBuiltHtml(route)) fail('pattern-market-not-built', { old: r.old_url });
  else if (!idsOf(route).has(application)) fail('pattern-fragment-missing', { old: r.old_url, expectedId: application });
}
if (rules.length > MAX_RULES) fail('too-many-rules', { rules: rules.length, limit: MAX_RULES });
const staticFailures = failures.length;

// ---- 2. live --------------------------------------------------------------------------------------
const remoteArg = process.argv.find((a) => a.startsWith('--base='));
const remoteBase = remoteArg ? remoteArg.slice('--base='.length).replace(/\/+$/, '') : null;
if (remoteBase && !/^https?:\/\/[^/]+$/.test(remoteBase)) {
  console.error('test-redirects: --base must be an origin such as https://www.example.com');
  process.exit(1);
}
const server = remoteBase ? { base: remoteBase, stop: async () => {} } : await ensureServer({ port: 8788 });
const results = { redirectsOk: 0, keepOk: 0, notFoundOk: 0, blogFallback: 0, pendingPost: 0 };
const get = (p) => fetch(server.base + p, { redirect: 'manual' });
const locationPath = (res) => {
  const loc = res.headers.get('location') ?? '';
  return loc.startsWith('http') ? loc.replace(/^https?:\/\/[^/]+/, '') : loc;
};
/** Follows only the host's own slash normalisation (308 to the same path with or without "/"). */
async function request(p) {
  let res = await get(p);
  let hops = 0;
  if (res.status === 308) {
    const next = locationPath(res);
    if (next === `${p}/` || `${next}/` === p) {
      res = await get(next);
      hops = 1;
      p = next;
    }
  }
  return { res, hops, finalPath: p };
}
try {
  for (const row of rows) {
    const p = oldPath(row.old_url);
    if (row.type === '301') {
      const { res } = await request(p);
      const location = locationPath(res);
      // Pattern rows for market-nested products land on the raw old application slug (alias anchor).
      const expected = row.implementation.startsWith('pattern:/industry/') ? `/industry/${p.split('/')[2]}/#${p.split('/')[3]}` : row.new_url;
      const acceptable = new Set([row.new_url, expected]);
      if (pendingPost(row.new_url)) {
        if (res.status === 302 && location === '/blog/') results.pendingPost++;
        else fail('wrong-redirect', { old: p, expected: '/blog/ (302, post not migrated yet)', status: res.status, location });
      } else if (res.status !== 301 || !acceptable.has(location)) fail('wrong-redirect', { old: p, expected: row.new_url, status: res.status, location });
      else {
        results.redirectsOk++;
        const [route, fragment] = location.split('#');
        if (fragment && !idsOf(route).has(fragment)) fail('live-fragment-missing', { old: p, location });
      }
    } else if (row.type === 'keep') {
      const { res } = await request(p);
      if (res.status === 200) results.keepOk++;
      else if (row.seed_type === 'post' && res.status === 302 && locationPath(res) === '/blog/') {
        results.keepOk++;
        results.blogFallback++; // post not migrated yet: temporary redirect to the blog index
      } else fail('keep-not-200', { old: p, status: res.status, location: locationPath(res) });
    } else if (row.type === '404') {
      const { res } = await request(p);
      if (res.status === 404) results.notFoundOk++;
      else fail('platform-path-redirected', { old: p, status: res.status, location: locationPath(res) });
    }
  }
  // Spot checks beyond the map: unknown product/synonym/job paths use the pattern rules.
  for (const [p, expected] of [
    ['/products/some-unknown-product/', '/product/'],
    ['/synonyms/some-unknown-synonym/', '/chemistries/'],
    ['/job/some-old-job/', '/careers/'],
  ]) {
    const res = await get(p);
    if (res.status !== 301 || locationPath(res) !== expected) fail('pattern-rule', { old: p, expected, status: res.status, location: locationPath(res) });
  }
} finally {
  await server.stop();
}

const report = {
  generatedAt: new Date().toISOString(),
  target: remoteBase ?? 'local next start (port 8788)',
  mapRows: rows.length,
  rules: rules.length,
  ruleLimit: MAX_RULES,
  checked: { redirects: redirecting.length, keep: rows.filter((r) => r.type === 'keep').length, platformPaths: rows.filter((r) => r.type === '404').length },
  passed: results,
  staticFailures,
  failures,
};
fs.mkdirSync(path.join(siteRoot, 'reports'), { recursive: true });
fs.writeFileSync(path.join(siteRoot, 'reports', remoteBase ? 'redirects-remote.json' : 'redirects.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`test-redirects: ${rows.length} mapped URLs, ${rules.length} rules (limit ${MAX_RULES})`);
console.log(`  301 rows with the expected status and Location: ${results.redirectsOk}/${redirecting.length - results.pendingPost}${results.pendingPost ? `; ${results.pendingPost} more point to a blog post that is not migrated yet (temporary 302 to /blog/)` : ''}`);
console.log(`  kept pages answering 200: ${results.keepOk - results.blogFallback}; blog posts not migrated yet (temporary 302 to /blog/): ${results.blogFallback}`);
console.log(`  platform paths left as 404: ${results.notFoundOk}/${report.checked.platformPaths}`);
console.log(`  destinations: ${destinations.size} distinct, all prerendered, fragments present, no chains: ${staticFailures === 0 ? 'yes' : 'NO'}`);
if (failures.length) {
  for (const f of failures.slice(0, 25)) console.error(`  FAIL ${JSON.stringify(f)}`);
  if (failures.length > 25) console.error(`  … and ${failures.length - 25} more (reports/redirects.json)`);
  process.exit(1);
}
console.log('test-redirects: 0 failures');
