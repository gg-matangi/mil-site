// Link check (budget B19) against the production server:
//  1. linkinator crawls every page from the home page and from the sitemap list: no broken internal
//     link, image, script or stylesheet (external sites are not contacted);
//  2. every internal link with a #fragment points at an id that exists on the target page
//     (checked on the prerendered HTML, because crawlers do not verify fragments).
// Writes reports/links.json. Exit 1 on any broken link.
import fs from 'node:fs';
import path from 'node:path';
import { LinkChecker } from 'linkinator';
import { listBuiltHtml, readBuiltHtml } from './lib/built-html.mjs';
import { ensureServer, siteRoot } from './lib/server.mjs';

const pages = listBuiltHtml();
const routes = pages.filter((p) => p.route !== '/404.html').map((p) => p.route);

// ---- fragments ------------------------------------------------------------------------------------
const ids = new Map(pages.map((p) => [p.route, new Set([...fs.readFileSync(p.file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const brokenFragments = [];
let fragmentLinks = 0;
for (const page of pages) {
  const html = readBuiltHtml(page.route);
  for (const m of html.matchAll(/<a\s[^>]*href="([^"]*#[^"]+)"/g)) {
    const [target, fragment] = m[1].replace(/&amp;/g, '&').split('#');
    if (/^(https?:|mailto:|tel:)/.test(target)) continue;
    fragmentLinks++;
    const route = target === '' ? page.route : target.split('?')[0];
    const known = ids.get(route);
    if (!known) brokenFragments.push({ page: page.route, href: m[1], reason: 'target page not built' });
    else if (!known.has(decodeURIComponent(fragment))) brokenFragments.push({ page: page.route, href: m[1], reason: 'no element with this id' });
  }
}

// ---- crawl ----------------------------------------------------------------------------------------
const server = await ensureServer({ port: 8788 });
let result;
try {
  const checker = new LinkChecker();
  result = await checker.check({
    path: routes.map((r) => `${server.base}${r}`),
    recurse: true,
    concurrency: 20,
    timeout: 20000,
    // Internal only: other sites (Google Maps, the careers portal, Cloudflare) are not contacted.
    linksToSkip: ['^(?!http://localhost:8788)', '^mailto:', '^tel:'],
  });
} finally {
  await server.stop();
}
const checked = result.links.filter((l) => l.state !== 'SKIPPED');
const broken = result.links.filter((l) => l.state === 'BROKEN').map((l) => ({ url: l.url.replace(server.base, ''), status: l.status, parent: l.parent?.replace(server.base, '') }));
const external = [...new Set(result.links.filter((l) => l.state === 'SKIPPED' && /^https?:/.test(l.url)).map((l) => new URL(l.url).origin))].sort();

const report = {
  generatedAt: new Date().toISOString(),
  pagesCrawled: routes.length,
  linksChecked: checked.length,
  fragmentLinksChecked: fragmentLinks,
  externalOriginsNotContacted: external,
  broken,
  brokenFragments,
};
fs.mkdirSync(path.join(siteRoot, 'reports'), { recursive: true });
fs.writeFileSync(path.join(siteRoot, 'reports', 'links.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`links: ${routes.length} pages crawled, ${checked.length} internal links and resources checked, ${fragmentLinks} fragment links checked`);
console.log(`links: external origins linked but not contacted: ${external.join(', ') || 'none'}`);
if (broken.length || brokenFragments.length) {
  for (const b of broken.slice(0, 30)) console.error(`  BROKEN ${b.status} ${b.url} (on ${b.parent})`);
  for (const b of brokenFragments.slice(0, 30)) console.error(`  BROKEN FRAGMENT ${b.href} on ${b.page}: ${b.reason}`);
  process.exit(1);
}
console.log('links: 0 broken');
