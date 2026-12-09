// Test-only build: same site compiled with NEXT_PUBLIC_TEST_HOOKS=1 and a fake GA4 id into
// .next-test, served on port 8789. Used by the Playwright "hooks" project (character state hook,
// consent banner with a tracker enabled). The production build (.next) never contains the hooks.
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const siteRoot = path.resolve(import.meta.dirname, '..');
const dist = '.next-test';
const env = {
  ...process.env,
  NEXT_DIST_DIR: dist,
  NEXT_PUBLIC_TEST_HOOKS: '1',
  NEXT_PUBLIC_GA4_ID: 'G-TEST000000',
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
  EMAIL_PROVIDER: 'mock',
  SHOW_PLACEHOLDERS: 'false',
};

function newestMtime(target) {
  if (!fs.existsSync(target)) return 0;
  const st = fs.statSync(target);
  if (!st.isDirectory()) return st.mtimeMs;
  let newest = 0;
  for (const e of fs.readdirSync(target, { withFileTypes: true })) {
    newest = Math.max(newest, newestMtime(path.join(target, e.name)));
  }
  return newest;
}

const buildId = path.join(siteRoot, dist, 'BUILD_ID');
const built = fs.existsSync(buildId) ? fs.statSync(buildId).mtimeMs : 0;
const sources = ['src', 'content', 'public', 'next.config.ts', 'package.json', 'design-tokens.json'];
const newest = Math.max(...sources.map((s) => newestMtime(path.join(siteRoot, s))));
const nextBin = path.join(siteRoot, 'node_modules', 'next', 'dist', 'bin', 'next');

if (built < newest || process.env.FORCE_TEST_BUILD === '1') {
  console.log('[serve-test-build] building test build into', dist);
  const res = spawnSync(process.execPath, [nextBin, 'build'], { cwd: siteRoot, env, stdio: 'inherit' });
  if (res.status !== 0) process.exit(res.status ?? 1);
} else {
  console.log('[serve-test-build] test build is up to date');
}
const child = spawn(process.execPath, [nextBin, 'start', '-p', '8789'], { cwd: siteRoot, env, stdio: 'inherit' });
const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
