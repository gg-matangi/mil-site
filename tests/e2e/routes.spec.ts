import { expect, test } from '@playwright/test';
import chemistryTiles from '../../content/boards/tiles.json' with { type: 'json' };
import { collectConsole, TEMPLATE_URLS, urlLabel } from '../helpers';

// Every template sample URL answers 200 (404 for the not-found page), has exactly one h1 and,
// except on home, a breadcrumb trail that ends on the current page.
for (const url of TEMPLATE_URLS) {
  test(`route ${urlLabel(url)}`, async ({ page }) => {
    const is404 = url === '/404.html';
    const log = collectConsole(page, { allow404: is404 });
    const response = await page.goto(url);
    expect(response?.status()).toBe(is404 ? 404 : 200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    const crumbs = page.locator('nav[aria-label="Breadcrumb"]');
    if (url === '/' || is404) {
      await expect(crumbs).toHaveCount(0);
    } else {
      await expect(crumbs).toHaveCount(1);
      await expect(crumbs.locator('li').first()).toHaveText('Home');
      await expect(crumbs.locator('[aria-current="page"]')).toHaveCount(1);
      const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(schema.some((s) => s.includes('"BreadcrumbList"'))).toBe(true);
    }
    // Next.js adds its own noindex tag on the not-found page, so there can be more than one.
    const robots = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((e) => e.getAttribute('content') ?? ''));
    if (is404 || url === '/contact/thank-you/') expect(robots.length > 0 && robots.every((r) => r.includes('noindex'))).toBe(true);
    else expect(robots.some((r) => r.includes('noindex'))).toBe(false);
    log.expectClean();
  });
}

test('unknown market, chemistry and blog slugs are 404 (dynamicParams = false)', async ({ request }) => {
  for (const url of ['/industry/not-a-market/', '/chemistry/not-a-chemistry/', '/blog/not-a-post/', '/chemistry/emulsifiers/', '/chemistry/nonionic/']) {
    const res = await request.get(url, { maxRedirects: 0 });
    expect([404, 301, 302, 307, 308], url).toContain(res.status());
    if (res.status() === 404) expect(await res.text()).toContain('find that page');
  }
});

test('every market and chemistry page answers 200', async ({ request }) => {
  const hrefs = chemistryTiles.tiles.filter((t) => t.kind === 'market' || t.kind === 'chemistry').map((t) => t.href);
  expect(hrefs).toHaveLength(36);
  for (const href of hrefs) expect((await request.get(href)).status(), href).toBe(200);
});

test('home links Custom Synthesis to /custom-synthesis/, never to the old /specialty-chemicals/ 404', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href*="specialty-chemicals"]')).toHaveCount(0);
  await expect(page.locator('#board a[data-tile-id="service:custom-synthesis"]')).toHaveAttribute('href', '/custom-synthesis/');
  await expect(page.locator('#offerings a[href="/custom-synthesis/"]')).toHaveCount(1);
});
