// JavaScript, 3D-chunk and font budgets (plan/11 B6, B7, B11) measured on the production build.
//  - initial JS per route: every <script src> and modulepreload in the prerendered HTML, gzipped, <= 170 KB
//  - 3D chunk(s): files containing the marker __MATANGI_3D_CHUNK__ plus the chunks only they pull in
//    must not be referenced by any HTML and must total <= 350 KB gzip
//  - fonts: <= 2 preloaded per page, all .woff2 files <= 120 KB in total
// Writes reports/bundle-budget.json. Exit 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { distDir, listBuiltHtml, siteRoot } from './lib/built-html.mjs';

const KB = 1024;
const BUDGET = { routeJs: 170 * KB, threeD: 350 * KB, fonts: 120 * KB, fontPreloads: 2 };
const MARKER = '__MATANGI_3D_CHUNK__';
const staticDir = path.join(distDir, 'static');
const gzipSize = (file) => zlib.gzipSync(fs.readFileSync(file), { level: 9 }).length;
const toFile = (url) => path.join(distDir, decodeURIComponent(url.replace(/^\/_next\//, '').split('?')[0]));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const allStatic = fs.existsSync(staticDir) ? walk(staticDir) : [];
const jsFiles = allStatic.filter((f) => f.endsWith('.js'));
const urlOf = (file) => '/_next/' + path.relative(distDir, file).split(path.sep).join('/');

// ---- per-route initial JS -----------------------------------------------------------------------
const pages = listBuiltHtml();
const referenced = new Set();
const legacyOnly = new Set();
const routes = [];
let failures = [];
for (const { route, file } of pages) {
  const html = fs.readFileSync(file, 'utf8');
  const urls = new Set();
  for (const m of html.matchAll(/<script[^>]+src="([^"]+\.js[^"]*)"[^>]*>/g)) {
    // `nomodule` scripts (Next's legacy polyfills) are never fetched by browsers that support
    // modules, i.e. every browser this site targets, so they are not part of the initial JS.
    if (/\snomodule/i.test(m[0])) {
      legacyOnly.add(m[1]);
      continue;
    }
    urls.add(m[1]);
  }
  for (const m of html.matchAll(/<link[^>]+rel="(?:modulepreload|preload)"[^>]*href="([^"]+\.js[^"]*)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/<link[^>]+href="([^"]+\.js[^"]*)"[^>]*rel="(?:modulepreload|preload)"/g)) urls.add(m[1]);
  let bytes = 0;
  for (const u of urls) {
    if (!u.startsWith('/_next/')) continue;
    const f = toFile(u);
    if (!fs.existsSync(f)) {
      failures.push(`${route}: referenced script not found in the build: ${u}`);
      continue;
    }
    referenced.add(urlOf(f));
    bytes += gzipSize(f);
  }
  const fontPreloads = [...html.matchAll(/<link[^>]+rel="preload"[^>]+\.woff2/g)].length;
  routes.push({ route, scripts: urls.size, gzipBytes: bytes, fontPreloads });
  if (bytes > BUDGET.routeJs) failures.push(`${route}: initial JS ${(bytes / KB).toFixed(1)} KB gzip > ${BUDGET.routeJs / KB} KB`);
  if (fontPreloads > BUDGET.fontPreloads) failures.push(`${route}: ${fontPreloads} fonts preloaded > ${BUDGET.fontPreloads}`);
}

// ---- 3D chunk ------------------------------------------------------------------------------------
// The lazy 3D code = every chunk that is never referenced by any HTML page and is reachable from the
// chunk carrying the marker (three.js and React Three Fiber are split into sibling chunks).
const markerFiles = jsFiles.filter((f) => fs.readFileSync(f, 'utf8').includes(MARKER));
const lazyOnly = jsFiles.filter((f) => !referenced.has(urlOf(f)));
const threeKeywords = /WebGLRenderer|AnimationMixer|GLTFLoader|MeshoptDecoder|__MATANGI_3D_CHUNK__|react-three-fiber|createRoot.*Canvas/;
const threeFiles = lazyOnly.filter((f) => markerFiles.includes(f) || threeKeywords.test(fs.readFileSync(f, 'utf8')));
const threeBytes = threeFiles.reduce((sum, f) => sum + gzipSize(f), 0);
const markerInHtml = markerFiles.filter((f) => referenced.has(urlOf(f)));
const threeInInitial = jsFiles.filter((f) => referenced.has(urlOf(f)) && /WebGLRenderer|AnimationMixer/.test(fs.readFileSync(f, 'utf8')));
if (markerFiles.length === 0) failures.push(`3D chunk not found: no built file contains ${MARKER}`);
if (markerInHtml.length) failures.push(`3D chunk is referenced by initial HTML: ${markerInHtml.map(urlOf).join(', ')}`);
if (threeInInitial.length) failures.push(`three.js code found in an initially loaded chunk: ${threeInInitial.map(urlOf).join(', ')}`);
if (threeBytes > BUDGET.threeD) failures.push(`3D chunks ${(threeBytes / KB).toFixed(1)} KB gzip > ${BUDGET.threeD / KB} KB`);

// ---- fonts ---------------------------------------------------------------------------------------
const fonts = allStatic.filter((f) => f.endsWith('.woff2')).map((f) => ({ file: urlOf(f), bytes: fs.statSync(f).size }));
const fontBytes = fonts.reduce((s, f) => s + f.bytes, 0);
if (fontBytes > BUDGET.fonts) failures.push(`fonts ${(fontBytes / KB).toFixed(1)} KB > ${BUDGET.fonts / KB} KB`);

// ---- report --------------------------------------------------------------------------------------
routes.sort((a, b) => b.gzipBytes - a.gzipBytes);
const report = {
  generatedAt: new Date().toISOString(),
  budgets: { routeInitialJsKb: BUDGET.routeJs / KB, threeDChunkKb: BUDGET.threeD / KB, fontsKb: BUDGET.fonts / KB, fontPreloads: BUDGET.fontPreloads },
  routes: routes.map((r) => ({ ...r, gzipKb: +(r.gzipBytes / KB).toFixed(1) })),
  maxRouteInitialJsKb: +(Math.max(0, ...routes.map((r) => r.gzipBytes)) / KB).toFixed(1),
  threeD: { gzipKb: +(threeBytes / KB).toFixed(1), referencedByHtml: markerInHtml.length > 0, files: threeFiles.map((f) => ({ file: urlOf(f), gzipKb: +(gzipSize(f) / KB).toFixed(1) })) },
  fonts: { totalKb: +(fontBytes / KB).toFixed(1), files: fonts },
  excludedNomoduleScripts: [...legacyOnly].map((u) => ({ file: u, gzipKb: +(gzipSize(toFile(u)) / KB).toFixed(1), note: 'legacy polyfills, nomodule: not fetched by modern browsers' })),
  failures,
};
fs.mkdirSync(path.join(siteRoot, 'reports'), { recursive: true });
fs.writeFileSync(path.join(siteRoot, 'reports', 'bundle-budget.json'), JSON.stringify(report, null, 2) + '\n');

console.log(`budget:js  ${routes.length} pages; heaviest initial JS: ${routes[0]?.route} ${(routes[0]?.gzipBytes / KB).toFixed(1)} KB gzip (budget ${BUDGET.routeJs / KB} KB)`);
for (const r of routes.slice(0, 5)) console.log(`  ${(r.gzipBytes / KB).toFixed(1).padStart(6)} KB  ${r.scripts} scripts  ${r.route}`);
console.log(`budget:3d  ${(threeBytes / KB).toFixed(1)} KB gzip in ${threeFiles.length} lazy chunk(s), not referenced by any HTML (budget ${BUDGET.threeD / KB} KB)`);
console.log(`budget:fonts ${(fontBytes / KB).toFixed(1)} KB in ${fonts.length} file(s) (budget ${BUDGET.fonts / KB} KB)`);
if (failures.length) {
  for (const f of failures) console.error(`  FAIL ${f}`);
  process.exit(1);
}
console.log('budget: OK');
