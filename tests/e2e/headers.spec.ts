import { expect, test } from '@playwright/test';
import { collectConsole } from '../helpers';

// Security headers come from headers() in next.config.ts (Vercel hosting; no _headers file).
test('security headers on pages, assets and the API', async ({ request }) => {
  for (const url of ['/', '/chemistry/peg/', '/contact/', '/404.html', '/api/enquiry/', '/images/brand/matangi-logo-474.png']) {
    const res = await request.get(url, { maxRedirects: 0 });
    const h = res.headers();
    expect(h['strict-transport-security'], url).toBe('max-age=31536000; includeSubDomains');
    expect(h['strict-transport-security']).not.toContain('preload');
    expect(h['x-content-type-options'], url).toBe('nosniff');
    expect(h['referrer-policy'], url).toBe('strict-origin-when-cross-origin');
    expect(h['x-frame-options'], url).toBe('DENY');
    expect(h['permissions-policy'], url).toContain('camera=()');
    const csp = h['content-security-policy'] ?? '';
    expect(csp, url).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-src https://challenges.cloudflare.com");
    expect(csp).toContain('https://va.vercel-scripts.com');
    expect(csp).not.toContain('cloudflareinsights');
    expect(csp).not.toContain('vercel.live'); // preview toolbar origin is allowed only on Vercel previews
    expect(csp).not.toContain("'unsafe-eval'");
    expect(h['x-powered-by']).toBeUndefined();
    // Local and production builds are indexable; only Vercel previews send X-Robots-Tag.
    expect(h['x-robots-tag']).toBeUndefined();
  }
});

test('cache headers: immutable build assets, 30 days for models', async ({ page, request }) => {
  await page.goto('/');
  const asset = await page.evaluate(() => document.querySelector<HTMLScriptElement>('script[src^="/_next/static/"]')?.getAttribute('src'));
  expect(asset).toBeTruthy();
  expect((await request.get(asset!)).headers()['cache-control']).toBe('public, max-age=31536000, immutable');
  expect((await request.get('/models/character-placeholder.glb')).headers()['cache-control']).toBe('public, max-age=2592000');
});

test('robots.txt and sitemap.xml are served; robots allows the site and points at the sitemap', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/User-Agent: \*/i);
  expect(robots).toMatch(/Allow: \//);
  expect(robots).toMatch(/Disallow: \/api\//);
  expect(robots).toContain('Sitemap: https://www.matangiindustries.com/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain('<loc>https://www.matangiindustries.com/chemistry/peg/</loc>');
  expect(xml).not.toContain('thank-you');
});

test('@3dperf no Content-Security-Policy violations on the main templates (form and 3D included)', async ({ page }) => {
  const log = collectConsole(page);
  const violations: string[] = [];
  await page.exposeFunction('__cspViolation', (v: string) => violations.push(v));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __cspViolation: (v: string) => void }).__cspViolation(`${e.violatedDirective} ${e.blockedURI}`));
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });
  for (const url of ['/?force3d=1', '/industry/agrochemicals/', '/chemistry/peg/', '/contact/', '/blog/benefits-using-wetting-agents-pesticide-applications/']) {
    await page.goto(url);
    await page.waitForLoadState('load');
    await page.mouse.move(50, 300);
    await page.mouse.move(80, 320);
    if (url.startsWith('/?')) await expect(page.locator('figure[data-3d]')).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
    if (url === '/contact/') await page.waitForFunction(() => document.querySelector('#enquiry-form [name="cf-turnstile-response"]')?.getAttribute('value'), null, { timeout: 20_000 });
  }
  expect(violations).toEqual([]);
  log.expectClean();
});
