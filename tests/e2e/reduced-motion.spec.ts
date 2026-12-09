import { expect, test } from '@playwright/test';
import tokens from '../../design-tokens.json' with { type: 'json' };
import { collectConsole, rgb } from '../helpers';

test.describe('prefers-reduced-motion: reduce', () => {
  test.use({ reducedMotion: 'reduce' });

  test('no canvas is ever created; poster shown; data-3d="none"', async ({ page }) => {
    const log = collectConsole(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    });
    const scriptUrls: string[] = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'script' || r.url().endsWith('.glb')) scriptUrls.push(r.url());
    });
    await page.goto('/');
    const figure = page.locator('figure[data-3d]');
    await expect(figure).toHaveAttribute('data-3d', 'none', { timeout: 15_000 });
    await page.waitForTimeout(1500);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(figure.locator('svg').first()).toBeVisible();
    // The model is never downloaded.
    expect(scriptUrls.filter((u) => u.endsWith('.glb'))).toEqual([]);
    log.expectClean();
  });

  test('tile colour and page accent swap instantly (transitions <= 0.01 s), arrow does not move', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('load');
    const tile = page.locator('#board a[data-tile-id="market:lube-additives"]');
    const durations = await tile.evaluate((el) => {
      const max = (v: string) => Math.max(...v.split(',').map((p) => (p.trim().endsWith('ms') ? parseFloat(p) / 1000 : parseFloat(p))));
      return {
        tile: max(getComputedStyle(el).transitionDuration),
        strip: max(getComputedStyle(document.querySelector('header > div')!, '::after').transitionDuration),
        head: max(getComputedStyle(document.querySelector('figure[data-3d] svg ellipse:nth-of-type(2)') ?? el).transitionDuration),
      };
    });
    expect(durations.tile).toBeLessThanOrEqual(0.01);
    expect(durations.strip).toBeLessThanOrEqual(0.01);
    expect(durations.head).toBeLessThanOrEqual(0.01);

    await tile.hover();
    // No transition to wait for: the colour is final within two animation frames (~33 ms).
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await tile.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb(tokens.color.hue.teal.deep));
    expect(await tile.locator('svg').last().evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  });
});
