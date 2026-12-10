import { expect, test, type Page } from '@playwright/test';

/** Sums transferred bytes (compressed, incl. headers) of every finished request via CDP. */
async function measure(page: Page, run: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  let bytes = 0;
  const urls = new Map<string, string>();
  const sizes: { url: string; bytes: number }[] = [];
  cdp.on('Network.requestWillBeSent', (e) => urls.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', (e) => {
    bytes += e.encodedDataLength;
    sizes.push({ url: urls.get(e.requestId) ?? '', bytes: e.encodedDataLength });
  });
  await run();
  return { bytes, sizes };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });
});

test('home first load without interaction: at most 1 MB transferred, no 3D code and no model', async ({ page }) => {
  const { bytes, sizes } = await measure(page, async () => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2500);
  });
  test.info().annotations.push({ type: 'transferred-kb', description: (bytes / 1024).toFixed(0) });
  expect(bytes).toBeLessThanOrEqual(1024 * 1024);
  expect(sizes.some((s) => s.url.endsWith('.glb'))).toBe(false);
  expect(sizes.filter((s) => s.url.endsWith('.js')).every((s) => s.bytes < 120 * 1024)).toBe(true);
});

test('@3dperf home with the 3D character running: at most 2.5 MB transferred in total', async ({ page }) => {
  const { bytes, sizes } = await measure(page, async () => {
    await page.goto('/?force3d=1');
    await page.waitForLoadState('load');
    await page.mouse.move(40, 200);
    await page.mouse.move(60, 220);
    await expect(page.locator('figure[data-3d]')).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
    await page.waitForLoadState('networkidle');
  });
  test.info().annotations.push({ type: 'transferred-kb', description: (bytes / 1024).toFixed(0) });
  expect(bytes).toBeLessThanOrEqual(2.5 * 1024 * 1024);
  const model = sizes.find((s) => s.url.endsWith('.glb'));
  expect(model).toBeTruthy();
  expect(model!.bytes).toBeLessThanOrEqual(500 * 1024);
});

for (const url of ['/industry/agrochemicals/', '/chemistry/fatty-alcohol-ethoxylate/', '/research-and-development/', '/contact/']) {
  test(`page weight ${url}: at most 1 MB on first load at a phone viewport`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { bytes } = await measure(page, async () => {
      await page.goto(url);
      await page.waitForLoadState('load');
      await page.waitForTimeout(3000); // the Turnstile widget keeps a connection open: no network-idle on /contact/
    });
    test.info().annotations.push({ type: 'transferred-kb', description: (bytes / 1024).toFixed(0) });
    expect(bytes).toBeLessThanOrEqual(1024 * 1024);
  });
}
