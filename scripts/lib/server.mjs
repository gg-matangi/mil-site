// Starts/stops `next start` for scripts that need a live server (links, redirects, lighthouse).
import { spawn, execSync } from 'node:child_process';
import path from 'node:path';

export const siteRoot = path.resolve(import.meta.dirname, '..', '..');

export async function isUp(url) {
  try {
    const res = await fetch(url, { redirect: 'manual' });
    return res.status > 0;
  } catch {
    return false;
  }
}

/**
 * Ensures a production server is listening on the port. Returns a stop() function
 * (a no-op when a server was already running and is reused).
 */
export async function ensureServer({ port = 8788, env = {}, distDir } = {}) {
  const base = `http://localhost:${port}`;
  if (await isUp(base + '/')) return { base, stop: async () => {}, reused: true };
  const nextBin = path.join(siteRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
  const child = spawn(process.execPath, [nextBin, 'start', '-p', String(port)], {
    cwd: siteRoot,
    env: {
      ...process.env,
      EMAIL_PROVIDER: 'mock',
      TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
      ...(distDir ? { NEXT_DIST_DIR: distDir } : {}),
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  const started = Date.now();
  while (Date.now() - started < 60000) {
    if (child.exitCode !== null) throw new Error(`next start exited early (${child.exitCode}):\n${log}`);
    if (await isUp(base + '/')) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!(await isUp(base + '/'))) {
    child.kill();
    throw new Error(`next start did not answer on ${base} within 60 s:\n${log}`);
  }
  const stop = async () => {
    if (child.exitCode !== null) return;
    if (process.platform === 'win32') {
      try {
        execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
      } catch {
        /* already gone */
      }
    } else child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
  };
  return { base, stop, reused: false };
}
