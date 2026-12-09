// Canonical origin and URL helpers. NEXT_PUBLIC_SITE_URL is the production origin (plan/10 §1).
export const SITE_NAME = 'Matangi Industries';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.matangiindustries.com').replace(/\/+$/, '');

/** '/about' -> '/about/'; keeps '/' and fragments; never touches file-like paths ('/og/default.png'). */
export function withTrailingSlash(path: string): string {
  const [base = '/', hash] = path.split('#');
  let p = base.startsWith('/') ? base : `/${base}`;
  if (!/\.[a-z0-9]+$/i.test(p) && !p.endsWith('/')) p += '/';
  return hash ? `${p}#${hash}` : p;
}

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${withTrailingSlash(path)}`;
}

/** True only on the Vercel production deployment (set in next.config.ts from VERCEL_ENV). */
export const IS_VERCEL_PRODUCTION = process.env.NEXT_PUBLIC_VERCEL_ENV_IS_PRODUCTION === '1';

/** Vercel preview/development deployments must never be indexed (DECISIONS.md, override D). */
export function isNonProductionDeployment(): boolean {
  const env = process.env.VERCEL_ENV;
  return env === 'preview' || env === 'development';
}
