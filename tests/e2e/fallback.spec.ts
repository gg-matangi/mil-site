import { expect, test } from '@playwright/test';
import tokens from '../../design-tokens.json' with { type: 'json' };
import { collectConsole, rgb } from '../helpers';

const stage = 'figure[data-3d]';

test.describe('character fallbacks', () => {
  test('poster is in the server HTML and visible with JavaScript disabled; tiles are plain links', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    const figure = page.locator(stage);
    await expect(figure).toHaveAttribute('data-3d', 'pending');
    await expect(figure.locator('svg').first()).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(figure.locator('figcaption')).toContainText('surfactant molecule');
    // The board works without JS: real links, CSS hover colour.
    const tile = page.locator('#board a[data-tile-id="market:agrochemicals"]');
    await expect(tile).toHaveAttribute('href', '/industry/agrochemicals/');
    await tile.hover();
    await expect(tile).toHaveCSS('background-color', rgb(tokens.color.hue.green.deep));
    await context.close();
  });

  test('@nowebgl WebGL disabled: data-3d="none", no canvas, poster stays, stage size unchanged, no console errors', async ({ page }) => {
    const log = collectConsole(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    });
    await page.goto('/', { waitUntil: 'commit' });
    const figure = page.locator(stage);
    const before = await figure.boundingBox();
    await expect(figure).toHaveAttribute('data-3d', 'none', { timeout: 15_000 });
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(figure.locator('svg').first()).toBeVisible();
    expect(await figure.boundingBox()).toEqual(before);
    await expect(page.getByTestId('pause-3d')).toHaveCount(0);

    // The poster head follows the page accent.
    const head = figure.locator('svg ellipse').nth(2);
    await expect(head).toHaveCSS('fill', rgb(tokens.color.accent.default.value));
    await page.locator('#board a[data-tile-id="market:textile"]').hover();
    await expect(head).toHaveCSS('fill', rgb(tokens.color.hue.indigo.deep));
    log.expectClean();
  });

  test('low-end device (2 CPU cores): poster only', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
    });
    await page.goto('/');
    await expect(page.locator(stage)).toHaveAttribute('data-3d', 'none', { timeout: 15_000 });
    await expect(page.locator('canvas')).toHaveCount(0);
  });

  test('data saver: poster only', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true, effectiveType: '4g' }) });
    });
    await page.goto('/');
    await expect(page.locator(stage)).toHaveAttribute('data-3d', 'none', { timeout: 15_000 });
    await expect(page.locator('canvas')).toHaveCount(0);
  });

  test('?no3d=1 forces the poster', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    });
    await page.goto('/?no3d=1');
    await expect(page.locator(stage)).toHaveAttribute('data-3d', 'none', { timeout: 15_000 });
    await expect(page.locator('canvas')).toHaveCount(0);
  });
});
