// Reads the Lighthouse results of the last run (.lighthouseci/lhr-*.json) and checks, for the home
// page: the LCP element is the <h1> (text), median LCP < 2.5 s, median CLS < 0.1 (budgets B3, B4).
// For every other measured URL it checks that the LCP element is text, not an image or canvas.
// Usage: npm run lighthouse   (or lighthouse -- --only=home)   then   node scripts/check-lcp-element.mjs
import fs from 'node:fs';
import path from 'node:path';

const siteRoot = path.resolve(import.meta.dirname, '..');
const dir = path.join(siteRoot, '.lighthouseci');
if (!fs.existsSync(dir)) {
  console.error('check-lcp-element: no Lighthouse results found (.lighthouseci). Run "npm run lighthouse" first.');
  process.exit(1);
}
const lhrs = fs
  .readdirSync(dir)
  .filter((n) => /^lhr-.*\.json$/.test(n))
  .map((n) => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
const median = (values) => {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.floor((v.length - 1) / 2)];
};
/** Lighthouse 13 reports the LCP node in the "lcp-breakdown-insight" audit; older versions in "largest-contentful-paint-element". */
function lcpNode(lhr) {
  for (const id of ['lcp-breakdown-insight', 'largest-contentful-paint-element', 'lcp-discovery-insight']) {
    const stack = [lhr.audits[id]?.details];
    while (stack.length) {
      const item = stack.pop();
      if (!item || typeof item !== 'object') continue;
      if (item.type === 'node' && item.snippet) return item;
      for (const value of Object.values(item)) if (value && typeof value === 'object') stack.push(value);
    }
  }
  return null;
}

const byUrl = new Map();
for (const lhr of lhrs) {
  const key = new URL(lhr.requestedUrl || lhr.finalDisplayedUrl).pathname;
  if (!byUrl.has(key)) byUrl.set(key, []);
  byUrl.get(key).push(lhr);
}
if (!byUrl.has('/')) {
  console.error('check-lcp-element: the home page ("/") is not in the Lighthouse results.');
  process.exit(1);
}

const problems = [];
for (const [url, runs] of byUrl) {
  const nodes = runs.map(lcpNode);
  const tags = nodes.map((n) => (n ? (/^<([a-z0-9]+)/i.exec(n.snippet)?.[1] ?? '?').toLowerCase() : 'none'));
  const lcp = median(runs.map((r) => r.audits['largest-contentful-paint'].numericValue));
  const cls = median(runs.map((r) => r.audits['cumulative-layout-shift'].numericValue));
  const preset = runs[0].configSettings?.formFactor ?? 'mobile';
  console.log(`${url}  [${preset}]  LCP element: <${[...new Set(tags)].join('>, <')}>  median LCP ${Math.round(lcp)} ms  median CLS ${cls.toFixed(3)}`);
  if (url === '/') {
    if (!tags.every((t) => t === 'h1')) problems.push(`home: the LCP element must be the <h1>, found <${tags.join('>, <')}> (${nodes.find((n) => n)?.selector ?? 'no node'})`);
    if (lcp >= 2500) problems.push(`home: median LCP ${Math.round(lcp)} ms >= 2500 ms`);
    if (cls >= 0.1) problems.push(`home: median CLS ${cls.toFixed(3)} >= 0.1`);
  } else if (tags.some((t) => ['img', 'picture', 'canvas', 'video', 'svg'].includes(t))) {
    problems.push(`${url}: the LCP element should be text, found <${tags.join('>, <')}>`);
  }
}
if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
  process.exit(1);
}
console.log('check-lcp-element: OK');
