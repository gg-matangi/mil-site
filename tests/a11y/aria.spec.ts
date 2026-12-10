import path from 'node:path';
import { expect, test } from '@playwright/test';
import { TEMPLATE_URLS, urlLabel } from '../helpers';

test('landmarks: one header, one main, one footer and a labelled main navigation on every template', async ({ page }) => {
  for (const url of TEMPLATE_URLS) {
    await page.goto(url);
    await expect(page.locator('header'), url).toHaveCount(1);
    await expect(page.locator('main'), url).toHaveCount(1);
    await expect(page.locator('footer'), url).toHaveCount(1);
    await expect(page.locator('nav[aria-label="Main"]'), url).toHaveCount(1);
    await expect(page.locator('html'), url).toHaveAttribute('lang', 'en');
    const unnamedNavs = await page.locator('nav:not([aria-label]):not([aria-labelledby])').count();
    expect(unnamedNavs, `${urlLabel(url)} has unnamed <nav>`).toBe(0);
  }
});

test('board is a list of links named by title + description; symbols and numbers are hidden from AT', async ({ page }) => {
  await page.goto('/');
  const board = page.getByRole('list', { name: 'Markets and services' });
  await expect(board.getByRole('listitem')).toHaveCount(10);
  await expect(board.getByRole('link', { name: 'Agro Chemicals Emulsifiers, wetting agents, adjuvants, ready-to-use surfactants' })).toBeVisible();
  const hidden = await board.locator('a[data-tile-id="market:agrochemicals"] [aria-hidden="true"]').allTextContents();
  expect(hidden.join(' ')).toContain('Ag');
  expect(hidden.join(' ')).toContain('01');
});

test('character: canvas hidden from AT and not focusable, figure caption present once, pause button exposes its state', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });
  await page.goto('/?force3d=1');
  await page.waitForLoadState('load');
  await page.mouse.move(40, 200);
  await page.mouse.move(60, 220);
  const figure = page.locator('figure[data-3d]');
  await expect(figure).toHaveAttribute('data-canvas-ready', '', { timeout: 20_000 });
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  await expect(canvas).toHaveAttribute('tabindex', '-1');
  expect(await canvas.evaluate((el) => el.closest('[inert], [aria-hidden="true"]') !== null)).toBe(true);
  await expect(figure.locator('figcaption')).toHaveCount(1);
  await expect(figure.locator('figcaption')).toContainText('Animated guide');
  await expect(figure.locator('svg').first()).toHaveAttribute('aria-hidden', 'true');
  const pause = page.getByRole('button', { name: 'Pause animation' });
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
  await pause.press('Enter');
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  // The snapshot of the accessibility tree does not mention the canvas.
  const snapshot = await figure.ariaSnapshot();
  expect(snapshot).not.toMatch(/canvas/i);
});

test('header disclosure buttons, breadcrumbs, tables and FAQ expose the right semantics', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/chemistry/fatty-alcohol-ethoxylate/');
  for (const name of ['Markets', 'Chemistries', 'Company']) {
    const button = page.getByRole('button', { name });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveAttribute('aria-controls', /nav-panel-/);
  }
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).locator('[aria-current="page"]')).toHaveText('Fatty Alcohol Ethoxylate');
  await expect(page.locator('main details summary').first()).toBeVisible();
  await page.goto('/industry/agrochemicals/');
  const table = page.getByRole('table').first();
  await expect(table.locator('caption')).toBeVisible();
  expect(await table.locator('th[scope="col"]').count()).toBeGreaterThan(2);
  await expect(page.getByRole('region', { name: /Agro emulsifiers for EC/ })).toHaveAttribute('tabindex', '0');
});

test('forced colors (Windows high contrast): tiles, focus ring and form stay visible', async ({ page }) => {
  const dir = path.resolve(import.meta.dirname, '..', '..', 'reports', 'screenshots');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/?no3d=1');
  const tile = page.locator('#board a[data-tile-id="market:agrochemicals"]');
  await tile.scrollIntoViewIfNeeded();
  const styles = await tile.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, color: cs.color, border: cs.borderTopWidth };
  });
  expect(styles.bg).not.toBe(styles.color);
  expect(parseFloat(styles.border)).toBeGreaterThan(0);
  await page.locator('#board a[data-tile-id="service:custom-synthesis"]').focus();
  await page.keyboard.press('Tab');
  expect(await tile.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: path.join(dir, 'home-forced-colors-1280.jpg'), type: 'jpeg', quality: 75 });
  await page.goto('/contact/');
  const input = page.locator('#field-name');
  expect(await input.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth))).toBeGreaterThan(0);
  await page.screenshot({ path: path.join(dir, 'contact-forced-colors-1280.jpg'), type: 'jpeg', quality: 75 });
});
