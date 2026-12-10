// Every content page must be prerendered at build time (hosting override B): the build's
// prerender manifest lists them, and nothing but /api/enquiry may be rendered on demand.
import fs from 'node:fs';
import path from 'node:path';
import { distDir, listBuiltHtml } from './lib/built-html.mjs';

const read = (name) => JSON.parse(fs.readFileSync(path.join(distDir, name), 'utf8'));
const prerender = read('prerender-manifest.json');
const routesManifest = read('routes-manifest.json');
const appPaths = Object.keys(read(path.join('server', 'app-paths-manifest.json')));
const pages = listBuiltHtml();
const problems = [];

// Dynamic segments must not fall back to on-demand rendering.
for (const [route, info] of Object.entries(prerender.dynamicRoutes ?? {})) {
  if (info.fallback !== false && info.fallback !== null) problems.push(`${route}: dynamic route with a fallback (${info.fallback})`);
}
// Every app route except the API endpoint and Next's internals has prerendered HTML.
const served = new Set(pages.map((p) => p.route));
for (const appPath of appPaths) {
  if (!appPath.endsWith('/page')) continue;
  const route = appPath.replace(/\/page$/, '') || '/';
  if (route.includes('[') || route.startsWith('/_')) continue;
  const normalised = route === '/' ? '/' : `${route}/`;
  if (!served.has(normalised)) problems.push(`${normalised}: no prerendered HTML (the page would be rendered on demand)`);
}
const dynamicHandlers = appPaths.filter((p) => p.endsWith('/route') && !/^\/(robots\.txt|sitemap\.xml)\//.test(p)).map((p) => p.replace(/\/route$/, ''));
if (dynamicHandlers.join(',') !== '/api/enquiry') problems.push(`unexpected route handlers: ${dynamicHandlers.join(', ')}`);
if (routesManifest.redirects?.length < 400) problems.push(`only ${routesManifest.redirects?.length} redirects in the build`);

const counts = { markets: pages.filter((p) => p.route.startsWith('/industry/')).length, chemistries: pages.filter((p) => p.route.startsWith('/chemistry/')).length, posts: pages.filter((p) => /^\/blog\/.+/.test(p.route)).length };
console.log(`check-static: ${pages.length - 1} prerendered pages + 404 (${counts.markets} markets, ${counts.chemistries} chemistries, ${counts.posts} blog posts); on-demand handlers: ${dynamicHandlers.join(', ')}; ${routesManifest.redirects?.length} redirect entries in the build`);
if (counts.markets !== 8) problems.push(`expected 8 market pages, found ${counts.markets}`);
if (counts.chemistries !== 28) problems.push(`expected 28 chemistry pages, found ${counts.chemistries}`);
if (pages.length - 1 < 52) problems.push(`expected at least 52 pages, found ${pages.length - 1}`);
if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
  process.exit(1);
}
console.log('check-static: OK (every content page is static)');
