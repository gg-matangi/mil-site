// Lighthouse CI against the production server (`next start` on port 8788). There is no static
// `out/` folder on Vercel hosting, so this wrapper starts the server, runs `lhci collect` for every
// template sample URL (3 runs each), `lhci assert` (medians) and `lhci upload` (HTML + JSON reports
// to reports/lighthouse/<preset>/), then writes a compact summary with the medians.
// Usage: node scripts/run-lighthouse.mjs lighthouserc.json [--only=home,/contact/] [--runs=3]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureServer, siteRoot } from './lib/server.mjs';

const args = process.argv.slice(2);
const configFile = args.find((a) => !a.startsWith('--')) || 'lighthouserc.json';
// `--only=home` means "/" (a bare "/" argument is rewritten into a Windows path by Git Bash).
const only = args
  .find((a) => a.startsWith('--only='))
  ?.slice(7)
  .split(',')
  .map((u) => (u === 'home' ? '/' : u));
const runs = args.find((a) => a.startsWith('--runs='))?.slice(7);
const config = JSON.parse(fs.readFileSync(path.join(siteRoot, configFile), 'utf8'));
const preset = config.ci.collect.settings?.preset === 'desktop' ? 'desktop' : 'mobile';
const urls = only ?? JSON.parse(fs.readFileSync(path.join(siteRoot, 'tests', 'template-urls.json'), 'utf8'));
const lhci = path.join(siteRoot, 'node_modules', '@lhci', 'cli', 'src', 'cli.js');
const run = (cmd, extra = []) => spawnSync(process.execPath, [lhci, cmd, `--config=${configFile}`, ...extra], { cwd: siteRoot, stdio: 'inherit' }).status ?? 1;

const outDir = path.join(siteRoot, config.ci.upload.outputDir);
fs.rmSync(path.join(siteRoot, '.lighthouseci'), { recursive: true, force: true });
fs.rmSync(outDir, { recursive: true, force: true });

const server = await ensureServer({ port: 8788 });
let collectStatus = 1;
let assertStatus = 1;
try {
  collectStatus = run('collect', [...urls.map((u) => `--url=${server.base}${u}`), ...(runs ? [`--numberOfRuns=${runs}`] : [])]);
  if (collectStatus === 0) {
    assertStatus = run('assert');
    run('upload');
  }
} finally {
  await server.stop();
}

// ---- summary of medians ---------------------------------------------------------------------------
const lhDir = path.join(siteRoot, '.lighthouseci');
const median = (values) => {
  const v = values.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
};
const byUrl = new Map();
if (fs.existsSync(lhDir)) {
  for (const f of fs.readdirSync(lhDir).filter((n) => /^lhr-.*\.json$/.test(n))) {
    const lhr = JSON.parse(fs.readFileSync(path.join(lhDir, f), 'utf8'));
    const key = new URL(lhr.requestedUrl || lhr.finalDisplayedUrl).pathname;
    if (!byUrl.has(key)) byUrl.set(key, []);
    byUrl.get(key).push(lhr);
  }
}
const rows = [...byUrl.entries()].map(([url, lhrs]) => {
  const cat = (id) => median(lhrs.map((l) => l.categories[id]?.score));
  const num = (id) => median(lhrs.map((l) => l.audits[id]?.numericValue));
  return {
    url,
    runs: lhrs.length,
    performance: cat('performance'),
    accessibility: cat('accessibility'),
    bestPractices: cat('best-practices'),
    seo: cat('seo'),
    lcpMs: Math.round(num('largest-contentful-paint') ?? 0),
    cls: +(num('cumulative-layout-shift') ?? 0).toFixed(3),
    tbtMs: Math.round(num('total-blocking-time') ?? 0),
    totalBytes: Math.round(num('total-byte-weight') ?? 0),
  };
});
rows.sort((a, b) => urls.indexOf(a.url) - urls.indexOf(b.url));
const summary = {
  preset,
  generatedAt: new Date().toISOString(),
  machine: { platform: `${os.type()} ${os.release()}`, cpu: os.cpus()[0]?.model, cores: os.cpus().length, memoryGb: Math.round(os.totalmem() / 2 ** 30) },
  lighthouseVersion: [...byUrl.values()][0]?.[0]?.lighthouseVersion ?? null,
  note: 'Medians of the runs per URL. /contact/thank-you/ and /404.html are noindex by design, so their SEO category (audit "is-crawlable") is reported but not asserted.',
  assertPassed: assertStatus === 0,
  rows,
};
fs.mkdirSync(path.join(siteRoot, 'reports', 'lighthouse'), { recursive: true });
fs.writeFileSync(path.join(siteRoot, 'reports', 'lighthouse', `summary-${preset}.json`), JSON.stringify(summary, null, 2) + '\n');
const pct = (s) => (s === null ? ' n/a' : String(Math.round(s * 100)).padStart(4));
console.log(`\nLighthouse ${preset} medians (${rows[0]?.runs ?? 0} runs per URL)`);
console.log(' perf a11y   bp  seo   LCP ms    CLS  TBT ms  URL');
for (const r of rows) console.log(`${pct(r.performance)} ${pct(r.accessibility)} ${pct(r.bestPractices)} ${pct(r.seo)} ${String(r.lcpMs).padStart(8)} ${r.cls.toFixed(3).padStart(6)} ${String(r.tbtMs).padStart(7)}  ${r.url}`);
console.log(`\nlighthouse ${preset}: ${collectStatus === 0 && assertStatus === 0 ? 'all assertions passed' : 'FAILED (see output above)'}; summary: reports/lighthouse/summary-${preset}.json`);
process.exit(collectStatus === 0 && assertStatus === 0 ? 0 : 1);
