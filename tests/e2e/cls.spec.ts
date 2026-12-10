import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { TEMPLATE_URLS } from '../helpers';

async function observeShifts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __shifts: { value: number; t: number; sources: string[] }[] };
    w.__shifts = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] })[]) {
        if (entry.hadRecentInput) continue;
        w.__shifts.push({ value: entry.value, t: entry.startTime, sources: (entry.sources ?? []).map((s) => (s.node as Element | undefined)?.tagName ?? '?') });
      }
    }).observe({ type: 'layout-shift', buffered: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });
}
const shifts = (page: Page) => page.evaluate(() => (window as unknown as { __shifts: { value: number; t: number; sources: string[] }[] }).__shifts);
const total = (list: { value: number }[]) => list.reduce((sum, s) => sum + s.value, 0);

for (const width of [1280, 390]) {
  test(`@3dperf home @${width}: CLS stays below 0.02 for 6 s, including when the 3D canvas replaces the poster`, async ({ page }) => {
    await observeShifts(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/?force3d=1');
    await page.waitForLoadState('load');
    const before = await page.locator('figure[data-3d]').boundingBox();
    // First interaction wakes the character. Pointer movement is not "recent input" for layout-shift
    // purposes, so any shift caused by the canvas swap would be counted.
    await page.mouse.move(40, 200);
    await page.mouse.move(60, 220);
    await expect(page.locator('figure[data-3d]')).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
    await page.waitForTimeout(6000);
    const list = await shifts(page);
    expect(total(list), JSON.stringify(list)).toBeLessThan(0.02);
    expect(await page.locator('figure[data-3d]').boundingBox()).toEqual(before);
    // Hovering tiles changes colour only.
    const count = list.length;
    for (const id of ['market:agrochemicals', 'market:textile', 'service:chemistries']) await page.locator(`#board a[data-tile-id="${id}"]`).hover();
    await page.waitForTimeout(500);
    expect((await shifts(page)).length).toBe(count);
  });
}

for (const url of ['/industry/agrochemicals/', '/chemistry/fatty-alcohol-ethoxylate/', '/contact/', '/research-and-development/', '/blog/benefits-using-wetting-agents-pesticide-applications/']) {
  // Web fonts are blocked here so that the result does not depend on whether the font happened to
  // arrive before or after first paint (machine load decides that). The font swap has its own test below.
  test(`CLS below 0.02 on ${url} (load, images, scroll; web fonts blocked)`, async ({ page }) => {
    await observeShifts(page);
    await page.route('**/*.woff2', (route) => route.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url);
    await page.waitForLoadState('load');
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
    const list = await shifts(page);
    expect(total(list), JSON.stringify(list)).toBeLessThan(0.02);
  });
}

// Font swap: the fonts are held back for 1.2 s so that every page is first painted in the fallback
// font and then re-laid-out in IBM Plex, which is what a slow connection does. Budget B4 is
// CLS < 0.1; 0.05 is the regression guard (measured maximum 0.025). Results go to reports/cls-font-swap.json.
const swapResults: Record<string, Record<string, number>> = {};
for (const width of [360, 1280]) {
  test(`font swap @${width}: late web fonts shift every template by less than 0.05`, async ({ browser }) => {
    test.setTimeout(240_000);
    for (const url of TEMPLATE_URLS) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 800 : 900 } });
      const page = await context.newPage();
      await observeShifts(page);
      await page.route('**/*.woff2', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await route.continue();
      });
      await page.goto(url === '/' ? '/?no3d=1' : url);
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(700);
      const list = await shifts(page);
      (swapResults[url] ??= {})[String(width)] = Number(total(list).toFixed(4));
      expect.soft(total(list), `${url} @${width}: ${JSON.stringify(list)}`).toBeLessThan(0.05);
      await context.close();
    }
  });
}
test.afterAll(() => {
  if (Object.keys(swapResults).length === 0) return;
  const file = path.resolve(import.meta.dirname, '..', '..', 'reports', 'cls-font-swap.json');
  const previous = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).results as Record<string, Record<string, number>>) : {};
  for (const [url, byWidth] of Object.entries(swapResults)) previous[url] = { ...previous[url], ...byWidth };
  const values = Object.values(previous).flatMap((v) => Object.values(v));
  fs.writeFileSync(file, JSON.stringify({ note: 'Cumulative layout shift when the web fonts arrive 1.2 s after navigation (fallback font painted first). Budget 0.1.', fontDelayMs: 1200, max: Math.max(...values), results: previous }, null, 2) + String.fromCharCode(10));
});
