import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { collectConsole, hasHorizontalScroll, TEMPLATE_URLS, urlLabel } from '../helpers';

// Budget B18: no horizontal scroll at 320, 360, 768, 1024 and 1440 px on every template, and a
// full-page screenshot of every template at 360 / 768 / 1024 / 1440 in reports/screenshots/.
const dir = path.resolve(import.meta.dirname, '..', '..', 'reports', 'screenshots');
const SHOT_WIDTHS = [360, 768, 1024, 1440];
test.beforeAll(() => fs.mkdirSync(dir, { recursive: true }));

for (const url of TEMPLATE_URLS) {
  test(`responsive ${urlLabel(url)}`, async ({ page }) => {
    test.setTimeout(120_000);
    const log = collectConsole(page, { allow404: url === '/404.html' });
    for (const width of [320, ...SHOT_WIDTHS]) {
      await page.setViewportSize({ width, height: width < 700 ? 800 : 900 });
      // Home is captured in its fallback state here (poster); the 3D state has its own test below.
      await page.goto(url === '/' ? '/?no3d=1' : url);
      await page.waitForLoadState('load');
      expect(await hasHorizontalScroll(page), `${url} scrolls horizontally at ${width}px`).toBe(false);
      // Nothing may stick out of the viewport either (clipped content would not scroll but is lost).
      const overflowing = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        return [...document.querySelectorAll('header *, main *, footer *')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return false;
            if (el.closest('.visually-hidden, iframe, [class*="turnstile"]')) return false; // clipped helpers (honeypot, hidden labels), third-party widget
            if (el.closest('[role="region"][tabindex="0"], [class*="list"], nav[aria-label="On this page"]') && getComputedStyle(el.closest('[role="region"][tabindex="0"], nav[aria-label="On this page"] ul') ?? el).overflowX !== 'visible') return false;
            return r.right > vw + 1 || r.left < -1;
          })
          .slice(0, 5)
          .map((el) => `${el.tagName}.${(el.getAttribute('class') ?? '').slice(0, 40)}`);
      });
      expect(overflowing, `${url} @${width}`).toEqual([]);
      if (SHOT_WIDTHS.includes(width)) {
        // Load lazy images before the capture.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 600) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 80));
          }
          // Wait for images that started loading, but never longer than 4 s in total.
          const pending = [...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => (i.addEventListener('load', r, { once: true }), i.addEventListener('error', r, { once: true }))));
          await Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 4000))]);
          window.scrollTo(0, 0);
        });
        const name = url === '/' ? 'home-fallback' : urlLabel(url);
        // Headless Chrome cannot capture a surface taller than 8,192 px in one piece (the picture
        // wraps around), so tall pages are saved in parts: name-360.jpg, name-360-part2.jpg, ...
        const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        const PART = 8000;
        for (const old of fs.readdirSync(dir).filter((file) => file.startsWith(`${name}-${width}-part`))) fs.rmSync(path.join(dir, old));
        for (let top = 0, part = 1; top < pageHeight; top += PART, part++) {
          await page.screenshot({
            path: path.join(dir, `${name}-${width}${part === 1 ? '' : `-part${part}`}.jpg`),
            fullPage: true,
            clip: { x: 0, y: top, width, height: Math.min(PART, pageHeight - top) },
            type: 'jpeg',
            quality: 72,
          });
        }
      }
    }
    log.expectClean();
  });
}

for (const width of SHOT_WIDTHS) {
  // @3dperf: software WebGL needs the CPU to itself, so these run in the serial 3D project.
  test(`@3dperf home with the 3D character @${width}`, async ({ page }) => {
    const log = collectConsole(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    });
    await page.setViewportSize({ width, height: width < 700 ? 800 : 900 });
    await page.goto('/?force3d=1');
    await page.waitForLoadState('load');
    await page.mouse.move(40, 200);
    await page.mouse.move(60, 220);
    await expect(page.locator('figure[data-3d]')).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
    await page.waitForTimeout(3500); // intro finished
    expect(await hasHorizontalScroll(page)).toBe(false);
    await page.screenshot({ path: path.join(dir, `home-3d-${width}.jpg`), fullPage: false, type: 'jpeg', quality: 80 });
    log.expectClean();
  });
}

test('200 % zoom equivalent (640 px layout viewport at 1280): no clipped text, no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  for (const url of ['/?no3d=1', '/chemistry/fatty-alcohol-ethoxylate/']) {
    await page.goto(url);
    expect(await hasHorizontalScroll(page)).toBe(false);
    // Text of a tile must lie inside the tile (tiles clip their decorative corner motif, never text).
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main a[data-tile-id]')]
        .filter((tile) => {
          const box = tile.getBoundingClientRect();
          return [...tile.querySelectorAll('span')].some((span) => {
            const r = span.getBoundingClientRect();
            return r.height > 0 && (r.bottom > box.bottom + 1 || r.right > box.right + 1);
          });
        })
        .map((tile) => tile.dataset.tileId),
    );
    expect(clipped).toEqual([]);
  }
});
