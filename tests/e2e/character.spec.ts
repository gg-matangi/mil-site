import { expect, test, type Page } from '@playwright/test';
import tokens from '../../design-tokens.json' with { type: 'json' };
import { collectConsole } from '../helpers';

// Headless Chromium renders WebGL through SwiftShader (software). The device is presented as a
// capable desktop so the capability check is deterministic on any build machine.
async function capableDevice(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
  });
}
const stage = 'figure[data-3d]';
/** The 3D code is requested only after the visitor's first interaction: move the pointer once. */
async function wake(page: Page) {
  await page.waitForLoadState('load');
  await page.mouse.move(40, 300);
  await page.mouse.move(60, 320);
}
// force3d=1 switches off only the runtime slow-device guard: software WebGL on a busy test machine
// can average > 50 ms per frame, which would (correctly) fall back to the poster. The guard itself is
// unit-tested (tests/unit/three-capability.test.ts).
const HOME_3D = '/?force3d=1';
type Hook = { getState: () => { clip: string | null; headColor: string; frames: number; introPlayed: boolean; frameloop: string } };
const hookState = (page: Page) => page.evaluate(() => (window as unknown as { __matangi3d?: Hook }).__matangi3d?.getState() ?? null);
const distance = (a: string, b: string) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
};

// @3dperf: tests that need the running character execute one at a time (see playwright.config.ts).
test.describe('@3dperf 3D character (production build)', () => {
  test('loads after idle: data-3d="full", one decorative canvas, stage size unchanged, no console errors', async ({ page }) => {
    const log = collectConsole(page);
    await capableDevice(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    const requested: string[] = [];
    page.on('request', (r) => requested.push(r.url().split('?')[0]!));
    await page.goto(HOME_3D, { waitUntil: 'commit' });
    const figure = page.locator(stage);
    await expect(figure).toBeVisible();
    const before = await figure.boundingBox();
    // Without any interaction the page stays on the poster and never requests the 3D chunk or model.
    await page.waitForLoadState('load');
    await page.waitForTimeout(2500);
    await expect(figure).toHaveAttribute('data-3d', 'pending');
    expect(requested.some((u) => u.endsWith('.glb'))).toBe(false);
    await wake(page);
    await expect(figure).toHaveAttribute('data-3d', 'full', { timeout: 20_000 });
    await expect.poll(() => requested.some((u) => u.endsWith('.glb'))).toBe(true);
    await expect(figure).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
    await expect(figure).toHaveAttribute('data-placeholder', 'true');
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveAttribute('tabindex', '-1');
    expect(await figure.boundingBox()).toEqual(before);
    // The poster is still in the DOM underneath (fallback if the context is lost).
    await expect(figure.locator('svg').first()).toBeAttached();
    // Test hooks are compiled out of the production build.
    expect(await page.evaluate(() => '__matangi3d' in window)).toBe(false);
    log.expectClean();
  });

  test('pause button stops the render loop and remembers the choice; hidden tab stops it too', async ({ page }) => {
    await capableDevice(page);
    await page.goto(HOME_3D);
    await wake(page);
    const figure = page.locator(stage);
    await expect(figure).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
    await expect(figure).toHaveAttribute('data-frameloop', 'always');

    const pause = page.getByRole('button', { name: 'Pause animation' });
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect(figure).toHaveAttribute('data-frameloop', 'never');
    expect(await page.evaluate(() => localStorage.getItem('matangi:3d-paused'))).toBe('1');
    await pause.click();
    await expect(figure).toHaveAttribute('data-frameloop', 'always');

    // Tab hidden -> 'never'; visible again -> 'always'.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(figure).toHaveAttribute('data-frameloop', 'never');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(figure).toHaveAttribute('data-frameloop', 'always');

    // Scrolled off screen -> 'never'.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(figure).toHaveAttribute('data-frameloop', 'never');
  });
});

test.describe('3D character with test hooks @hooks3d', () => {
  test('intro then idle, session flag, head tint follows the focused tile, pause stops frames', async ({ page }) => {
    const log = collectConsole(page);
    await capableDevice(page);
    // Tall viewport: stage and tile board are on screen together, so focusing a tile does not scroll
    // the character out of view (it pauses, by design, when it is off screen).
    await page.setViewportSize({ width: 1280, height: 1400 });
    await page.goto(HOME_3D);
    await wake(page);
    const figure = page.locator(stage);
    await expect(figure).toHaveAttribute('data-canvas-ready', '', { timeout: 30_000 });

    // First visit of the session: intro, then idle.
    await expect.poll(async () => (await hookState(page))?.clip, { timeout: 5_000 }).toBe('intro');
    expect(await page.evaluate(() => sessionStorage.getItem('matangi:intro-seen'))).toBe('1');
    await expect.poll(async () => (await hookState(page))?.clip, { timeout: 15_000 }).toBe('idle');

    // Head colour starts at brand blue and moves toward the focused tile's deep hue within 1.5 s.
    const blue = tokens.color.accent.default.value;
    const plum = tokens.color.hue.plum.deep;
    await expect.poll(async () => distance((await hookState(page))!.headColor, blue), { timeout: 5_000 }).toBeLessThan(12);
    await page.locator('#board a[data-tile-id="market:agrochemicals"]').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#board a[data-tile-id="market:personal-and-home-care"]')).toBeFocused();
    const startDistance = distance(blue, plum);
    await expect
      .poll(async () => distance((await hookState(page))!.headColor, plum), { timeout: 1_500, intervals: [100] })
      .toBeLessThan(startDistance * 0.5);

    // Pause: the frame counter stops; play: it runs again.
    await page.getByRole('button', { name: 'Pause animation' }).click();
    await expect(figure).toHaveAttribute('data-frameloop', 'never');
    await page.waitForTimeout(300);
    const frozen = (await hookState(page))!.frames;
    await page.waitForTimeout(600);
    expect((await hookState(page))!.frames).toBe(frozen);
    await page.getByRole('button', { name: 'Pause animation' }).click();
    await expect.poll(async () => (await hookState(page))!.frames, { timeout: 5_000 }).toBeGreaterThan(frozen);

    // Second page load in the same session: no intro.
    await page.reload();
    await wake(page);
    await expect(figure).toHaveAttribute('data-canvas-ready', '', { timeout: 30_000 });
    await expect.poll(async () => (await hookState(page))?.clip, { timeout: 5_000 }).toBe('idle');
    expect((await hookState(page))!.introPlayed).toBe(false);
    log.expectClean();
  });
});
