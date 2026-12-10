// Validates the JSON-LD of every prerendered page (plan/10 §2): valid JSON with @context and @type,
// Organization everywhere (trading name only, no unconfirmed facts), WebSite on home,
// BreadcrumbList on every page except home and 404, FAQPage questions and answers equal to the
// visible FAQ, BlogPosting on posts. Exit 1 on any failure.
import fs from 'node:fs';
import { listBuiltHtml } from './lib/built-html.mjs';

const failures = [];
const decode = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
let blocks = 0;
const typeCount = {};

for (const { route, file } of listBuiltHtml()) {
  const html = fs.readFileSync(file, 'utf8');
  const items = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    blocks++;
    try {
      const data = JSON.parse(m[1]);
      for (const item of Array.isArray(data) ? data : [data]) {
        if (item['@context'] !== 'https://schema.org') failures.push(`${route}: JSON-LD without @context https://schema.org`);
        if (!item['@type']) failures.push(`${route}: JSON-LD without @type`);
        items.push(item);
        typeCount[item['@type']] = (typeCount[item['@type']] ?? 0) + 1;
      }
    } catch (e) {
      failures.push(`${route}: JSON-LD is not valid JSON (${e.message})`);
    }
  }
  const types = items.map((i) => i['@type']);
  const org = items.find((i) => i['@type'] === 'Organization');
  if (!org) failures.push(`${route}: Organization schema missing`);
  else {
    if (org.name !== 'Matangi Industries') failures.push(`${route}: Organization name is "${org.name}" (only the trading name is published until D-06)`);
    for (const key of ['foundingDate', 'legalName', 'numberOfEmployees']) if (key in org) failures.push(`${route}: Organization carries unconfirmed "${key}"`);
    if (!org.address?.postalCode || !org.telephone || !org.email) failures.push(`${route}: Organization lacks address, telephone or e-mail`);
  }
  if (route === '/' && !types.includes('WebSite')) failures.push('/: WebSite schema missing');
  if (route !== '/' && route !== '/404.html') {
    const crumbs = items.find((i) => i['@type'] === 'BreadcrumbList');
    if (!crumbs) failures.push(`${route}: BreadcrumbList missing`);
    else {
      const list = crumbs.itemListElement ?? [];
      if (list.length < 2 || list.some((e, i) => e.position !== i + 1 || !/^https:\/\//.test(e.item))) failures.push(`${route}: BreadcrumbList malformed`);
      const visible = [...(html.match(/<nav aria-label="Breadcrumb"[\s\S]*?<\/nav>/)?.[0] ?? '').matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => decode(m[1]));
      if (visible.join(' > ') !== list.map((e) => e.name).join(' > ')) failures.push(`${route}: BreadcrumbList differs from the visible breadcrumbs`);
    }
  }
  if (route.startsWith('/chemistry/')) {
    const faq = items.find((i) => i['@type'] === 'FAQPage');
    const visibleQ = [...html.matchAll(/data-faq-question="true">([\s\S]*?)<\/span>/g)].map((m) => decode(m[1]));
    const visibleA = [...html.matchAll(/data-faq-answer="true">([\s\S]*?)<\/div>/g)].map((m) => decode(m[1]));
    if (!faq) failures.push(`${route}: FAQPage schema missing`);
    else {
      const q = faq.mainEntity.map((e) => e.name.replace(/\s+/g, ' ').trim());
      const a = faq.mainEntity.map((e) => e.acceptedAnswer.text.replace(/\s+/g, ' ').trim());
      if (JSON.stringify(q) !== JSON.stringify(visibleQ)) failures.push(`${route}: FAQPage questions differ from the visible FAQ`);
      if (JSON.stringify(a) !== JSON.stringify(visibleA)) failures.push(`${route}: FAQPage answers differ from the visible FAQ`);
      if (q.length < 4) failures.push(`${route}: only ${q.length} FAQs`);
    }
  } else if (types.includes('FAQPage')) failures.push(`${route}: unexpected FAQPage schema`);
  if (/^\/blog\/.+/.test(route)) {
    const post = items.find((i) => i['@type'] === 'BlogPosting');
    if (!post?.headline || !post.datePublished || !post.dateModified || !post.image) failures.push(`${route}: BlogPosting incomplete`);
  }
  if (types.includes('Product')) failures.push(`${route}: Product schema is not allowed in phase 1`);
}
console.log(`check-structured-data: ${blocks} JSON-LD blocks; ${Object.entries(typeCount).map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (failures.length) {
  for (const f of failures) console.error(`  FAIL ${f}`);
  process.exit(1);
}
console.log('check-structured-data: OK');
