// SEO hygiene over the prerendered HTML (budget B21, plan/10 §1 and §3):
// unique titles and descriptions within length rules, exactly one h1, no skipped heading levels,
// self-referencing canonical on every indexable page, noindex only where intended, alt on every
// image, and a sitemap that lists exactly the indexable routes. Exit 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { appDir, listBuiltHtml } from './lib/built-html.mjs';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.matangiindustries.com').replace(/\/+$/, '');
const NOINDEX = new Set(['/contact/thank-you/', '/404.html']);
const failures = [];
const warnings = [];
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const pages = listBuiltHtml().map(({ route, file }) => ({ route, html: fs.readFileSync(file, 'utf8') }));
const titles = new Map();
const descriptions = new Map();

for (const { route, html } of pages) {
  const head = html.slice(0, html.indexOf('</head>'));
  const title = decode(/<title>([^<]*)<\/title>/.exec(head)?.[1] ?? '');
  const metas = [...head.matchAll(/<meta\s[^>]*>/g)].map((m) => m[0]);
  const description = decode(attr(metas.find((m) => /name="description"/.test(m)) ?? '', 'content') ?? '');
  const robots = metas.filter((m) => /name="robots"/.test(m)).map((m) => attr(m, 'content') ?? '');
  const canonical = attr([...head.matchAll(/<link\s[^>]*rel="canonical"[^>]*>/g)].map((m) => m[0])[0] ?? '', 'href');
  const indexable = !NOINDEX.has(route);

  if (!title) failures.push(`${route}: missing <title>`);
  else {
    if (titles.has(title)) failures.push(`${route}: title duplicates ${titles.get(title)} ("${title}")`);
    titles.set(title, route);
    if (title.length > 70) failures.push(`${route}: title is ${title.length} characters (max 70)`);
    else if (title.length > 60) warnings.push(`${route}: title is ${title.length} characters (target 60 or fewer)`);
  }
  if (indexable) {
    if (!description) failures.push(`${route}: missing meta description`);
    else {
      if (descriptions.has(description)) failures.push(`${route}: description duplicates ${descriptions.get(description)}`);
      descriptions.set(description, route);
      if (description.length > 160) failures.push(`${route}: description is ${description.length} characters (max 160)`);
      if (description.length < 50) failures.push(`${route}: description is ${description.length} characters (min 50)`);
    }
    const expected = `${SITE}${route}`;
    if (canonical !== expected) failures.push(`${route}: canonical is "${canonical}", expected "${expected}"`);
    if (robots.some((r) => r.includes('noindex'))) failures.push(`${route}: indexable page carries noindex`);
  } else if (!robots.some((r) => r.includes('noindex'))) failures.push(`${route}: must be noindex`);

  if (!/<html[^>]*\slang="en"/.test(html)) failures.push(`${route}: <html lang="en"> missing`);
  for (const prop of ['og:title', 'og:url', 'og:image', 'og:site_name']) {
    if (indexable && !metas.some((m) => m.includes(`property="${prop}"`))) failures.push(`${route}: missing ${prop}`);
  }

  const body = html.slice(html.indexOf('<body'));
  const headings = [...body.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  const h1 = headings.filter((h) => h === 1).length;
  if (h1 !== 1) failures.push(`${route}: ${h1} h1 elements (expected exactly 1)`);
  let previous = 0;
  for (const level of headings) {
    if (previous && level > previous + 1) {
      failures.push(`${route}: heading level jumps from h${previous} to h${level}`);
      break;
    }
    previous = level;
  }
  for (const img of body.matchAll(/<img\s[^>]*>/g)) {
    if (attr(img[0], 'alt') === undefined) failures.push(`${route}: <img> without alt (${attr(img[0], 'src')})`);
  }
}

// ---- sitemap and robots ---------------------------------------------------------------------------
const readBody = (name) => {
  for (const candidate of [`${name}.body`, name]) {
    const file = path.join(appDir, candidate);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return fs.readFileSync(file, 'utf8');
  }
  return null;
};
const sitemap = readBody('sitemap.xml');
if (!sitemap) failures.push('sitemap.xml was not generated');
else {
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expected = pages.filter((p) => !NOINDEX.has(p.route)).map((p) => `${SITE}${p.route}`);
  for (const url of expected) if (!listed.includes(url)) failures.push(`sitemap.xml: missing ${url}`);
  for (const url of listed) if (!expected.includes(url)) failures.push(`sitemap.xml: lists ${url}, which is not an indexable built page`);
  if (new Set(listed).size !== listed.length) failures.push('sitemap.xml: duplicate URLs');
  console.log(`check-seo: sitemap.xml lists ${listed.length} URLs (indexable pages built: ${expected.length})`);
}
const robotsTxt = readBody('robots.txt');
if (!robotsTxt) failures.push('robots.txt was not generated');
else {
  if (!/Sitemap:\s*\S+\/sitemap\.xml/.test(robotsTxt)) failures.push('robots.txt: Sitemap line missing');
  if (!/Disallow:\s*\/api\//.test(robotsTxt)) failures.push('robots.txt: /api/ is not disallowed');
  if (/Disallow:\s*\/(_next|images|wp-content)/.test(robotsTxt)) failures.push('robots.txt: assets must not be blocked');
}

console.log(`check-seo: ${pages.length} pages, ${titles.size} unique titles, ${descriptions.size} unique descriptions`);
for (const w of warnings) console.log(`  note ${w}`);
if (failures.length) {
  for (const f of failures) console.error(`  FAIL ${f}`);
  process.exit(1);
}
console.log('check-seo: OK');
