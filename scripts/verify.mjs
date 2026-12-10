// One command for the whole quality chain (plan/11 §2): runs every check in order, stops at the
// first failure and writes reports/verify-summary.md.
//   npm run verify                 full chain (about an hour: Lighthouse runs 3 times per URL, mobile and desktop)
//   npm run verify -- --quick      without Lighthouse
//   npm run verify -- --from=links start at a given step (after fixing a failure)
// The production build is made with SHOW_PLACEHOLDERS=false, exactly as it ships.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const siteRoot = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const quick = args.includes('--quick');
const from = args.find((a) => a.startsWith('--from='))?.slice(7);
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const steps = [
  { id: 'lint', label: 'ESLint', cmd: ['run', 'lint'] },
  { id: 'typecheck', label: 'TypeScript', cmd: ['run', 'typecheck'] },
  { id: 'test', label: 'Unit tests (Vitest)', cmd: ['run', 'test'] },
  { id: 'build', label: 'Production build (placeholders hidden)', cmd: ['run', 'build'], env: { SHOW_PLACEHOLDERS: 'false' }, freePorts: true },
  { id: 'static-pages', label: 'All content pages prerendered (none dynamic)', node: ['scripts/check-static.mjs'] },
  { id: 'budget', label: 'JavaScript, 3D chunk and font budgets', cmd: ['run', 'budget:js'] },
  { id: 'model', label: 'Character model contract', cmd: ['run', 'check:model'] },
  { id: 'contrast', label: 'Colour contrast of all token pairs', cmd: ['run', 'check:contrast'] },
  { id: 'seo', label: 'SEO and structured data', cmd: ['run', 'check:seo'] },
  { id: 'claims', label: 'No unconfirmed company claims in HTML', cmd: ['run', 'check:claims'] },
  { id: 'images', label: 'Images: size attributes, alt, files', node: ['scripts/check-images.mjs'] },
  { id: 'redirects', label: 'Redirect map (2,485 old URLs, live)', cmd: ['run', 'test:redirects'] },
  { id: 'e2e', label: 'Browser tests (Playwright)', cmd: ['run', 'test:e2e'] },
  { id: 'a11y', label: 'Accessibility (axe, WCAG 2.2 AA) and ARIA', cmd: ['run', 'a11y'] },
  { id: 'links', label: 'Links and anchors', cmd: ['run', 'links'] },
  ...(quick
    ? []
    : [
        { id: 'lighthouse', label: 'Lighthouse mobile, every template (median of 3)', cmd: ['run', 'lighthouse'] },
        { id: 'lcp', label: 'Home LCP element is the H1', node: ['scripts/check-lcp-element.mjs'] },
        { id: 'lighthouse-desktop', label: 'Lighthouse desktop, every template (median of 3)', cmd: ['run', 'lighthouse:desktop'] },
      ]),
];

function freePorts() {
  // A running `next start` would keep serving the previous build.
  if (process.platform !== 'win32') return;
  for (const port of [8788, 8789]) {
    const out = spawnSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' }).stdout ?? '';
    for (const line of out.split(/\r?\n/)) {
      if (line.includes(`:${port} `) && /LISTENING/.test(line)) spawnSync('taskkill', ['/PID', line.trim().split(/\s+/).pop(), '/T', '/F'], { stdio: 'ignore' });
    }
  }
}

const results = [];
let failed = false;
let started = !from;
for (const step of steps) {
  if (!started) {
    if (step.id !== from) {
      results.push({ ...step, status: 'skipped (--from)', seconds: 0 });
      continue;
    }
    started = true;
  }
  if (failed) {
    results.push({ ...step, status: 'not run', seconds: 0 });
    continue;
  }
  if (step.freePorts) freePorts();
  console.log(`\n=== ${step.label} ===`);
  const t0 = Date.now();
  const run = step.node
    ? spawnSync(process.execPath, step.node, { cwd: siteRoot, stdio: 'inherit', env: { ...process.env, ...step.env } })
    : spawnSync(npm, step.cmd, { cwd: siteRoot, stdio: 'inherit', env: { ...process.env, ...step.env }, shell: process.platform === 'win32' });
  const seconds = Math.round((Date.now() - t0) / 1000);
  const ok = run.status === 0;
  results.push({ ...step, status: ok ? 'passed' : 'FAILED', seconds });
  if (!ok) failed = true;
}

const lines = [
  '# Verify summary',
  '',
  `Run on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${os.type()} ${os.release()} · ${os.cpus()[0]?.model ?? 'CPU'} (${os.cpus().length} threads) · Node ${process.version}`,
  `Mode: ${quick ? 'quick (no Lighthouse)' : 'full'}${from ? `, started at "${from}"` : ''}. Build made with SHOW_PLACEHOLDERS=false.`,
  '',
  '| Step | Result | Time |',
  '|---|---|---|',
  ...results.map((r) => `| ${r.label} | ${r.status} | ${r.seconds ? `${r.seconds} s` : ''} |`),
  '',
  failed ? `**Result: FAILED at "${results.find((r) => r.status === 'FAILED').label}".** Fix it and re-run with \`npm run verify -- --from=${results.find((r) => r.status === 'FAILED').id}\`.` : '**Result: every step passed.**',
  '',
];
fs.mkdirSync(path.join(siteRoot, 'reports'), { recursive: true });
fs.writeFileSync(path.join(siteRoot, 'reports', 'verify-summary.md'), lines.join('\n'));
console.log('\n' + lines.slice(5).join('\n'));
process.exit(failed ? 1 : 0);
