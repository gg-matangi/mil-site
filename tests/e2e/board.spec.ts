import { expect, test, type Page } from '@playwright/test';
import tilesJson from '../../content/boards/tiles.json' with { type: 'json' };
import tokens from '../../design-tokens.json' with { type: 'json' };
import { collectConsole, rgb } from '../helpers';

type Hue = keyof typeof tokens.color.hue;
const hue = (name: string) => tokens.color.hue[name as Hue] as { tint: string; deep: string; ink: string };
const homeTiles = [
  tilesJson.tiles.find((t) => t.id === 'service:custom-synthesis')!,
  ...tilesJson.tiles.filter((t) => t.kind === 'market'),
  tilesJson.tiles.find((t) => t.id === 'service:chemistries')!,
];
const board = (page: Page) => page.locator('#board ul[data-board]');
const accentOf = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toUpperCase());

test.describe('tile board @css', () => {
  for (const [width, columns] of [
    [360, 2],
    [768, 4],
    [1024, 6],
    [1440, 8],
  ] as const) {
    test(`grid has ${columns} columns at ${width} px, DOM order = visual order`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const info = await board(page).evaluate((ul) => ({
        display: getComputedStyle(ul).display,
        columns: getComputedStyle(ul).gridTemplateColumns.split(' ').length,
        flow: getComputedStyle(ul).gridAutoFlow,
        boxes: [...ul.querySelectorAll('a[data-tile-id]')].map((a) => {
          const r = a.getBoundingClientRect();
          return { id: (a as HTMLElement).dataset.tileId!, top: Math.round(r.top), left: Math.round(r.left) };
        }),
      }));
      expect(info.display).toBe('grid');
      expect(info.columns).toBe(columns);
      expect(info.flow).not.toContain('dense');
      // Reading order (top, then left) must equal DOM order.
      const visual = [...info.boxes].sort((a, b) => a.top - b.top || a.left - b.left).map((b) => b.id);
      expect(visual).toEqual(info.boxes.map((b) => b.id));
      expect(info.boxes.map((b) => b.id)).toEqual(homeTiles.map((t) => t.id));
    });
  }

  test('every tile is a link whose accessible name is title + description; the board is a list', async ({ page }) => {
    await page.goto('/');
    await expect(board(page)).toHaveAttribute('role', 'list');
    await expect(page.getByRole('list', { name: 'Markets and services' })).toBeVisible();
    for (const tile of homeTiles) {
      const link = board(page).locator(`a[data-tile-id="${tile.id}"]`);
      await expect(link).toHaveAttribute('href', tile.href);
      await expect(link).toHaveAccessibleName(`${tile.title} ${tile.description}`);
      expect(await link.evaluate((el) => el.tagName)).toBe('A');
    }
  });

  test('hover and keyboard focus give the same background (the deep hue) and never move the tile', async ({ page }) => {
    const log = collectConsole(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    for (const tile of [homeTiles[1]!, homeTiles[4]!, homeTiles[9]!]) {
      const link = board(page).locator(`a[data-tile-id="${tile.id}"]`);
      const deep = rgb(hue(tile.hue).deep);
      await link.scrollIntoViewIfNeeded();
      const before = await link.boundingBox();
      await expect(link).toHaveCSS('background-color', rgb(hue(tile.hue).tint));

      await link.hover();
      await expect(link).toHaveCSS('background-color', deep);
      await expect(link).toHaveCSS('color', 'rgb(255, 255, 255)');
      const hovered = await link.boundingBox();
      expect(hovered).toEqual(before);

      await page.mouse.move(2, 2);
      await expect(link).toHaveCSS('background-color', rgb(hue(tile.hue).tint));

      // Keyboard focus: Shift+Tab from the next tile (or Tab from the previous one).
      const index = homeTiles.indexOf(tile);
      const neighbour = board(page).locator(`a[data-tile-id="${homeTiles[index - 1]!.id}"]`);
      await neighbour.focus();
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
      await expect(link).toHaveCSS('background-color', deep);
      await expect(link).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(link).toHaveCSS('outline-width', '3px');
      expect(await link.boundingBox()).toEqual(before);
      await link.evaluate((el) => (el as HTMLElement).blur());
    }
    log.expectClean();
  });

  test('tab order through the board follows DOM order', async ({ page }) => {
    await page.goto('/');
    await board(page).locator('a[data-tile-id]').first().focus();
    const seen: string[] = [];
    for (let i = 0; i < homeTiles.length; i++) {
      seen.push((await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tileId)) ?? '');
      await page.keyboard.press('Tab');
    }
    expect(seen).toEqual(homeTiles.map((t) => t.id));
  });
});

test.describe('page accent @accent', () => {
  test('focusing a tile sets --accent on <html> to its deep hue; blur returns to brand blue', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    expect(await accentOf(page)).toBe('#2C6598');
    const tile = homeTiles[2]!; // Personal and Home Care (plum)
    const link = board(page).locator(`a[data-tile-id="${tile.id}"]`);
    await board(page).locator(`a[data-tile-id="${homeTiles[1]!.id}"]`).focus();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect.poll(() => accentOf(page)).toBe(hue(tile.hue).deep.toUpperCase());
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--accent').toUpperCase())).toBe(hue(tile.hue).deep.toUpperCase());
    await expect(page.locator('html')).toHaveAttribute('data-accent-active', '');

    await link.evaluate((el) => (el as HTMLElement).blur());
    await expect.poll(() => accentOf(page)).toBe('#2C6598');
    await expect(page.locator('html')).not.toHaveAttribute('data-accent-active');
  });

  test('hovering moves the accent between tiles without flashing back to the default', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('load');
    await page.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { __accents: string[] }).__accents = seen;
      new MutationObserver(() => seen.push(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toUpperCase())).observe(
        document.documentElement,
        { attributes: true, attributeFilter: ['style'] },
      );
    });
    const a = board(page).locator(`a[data-tile-id="${homeTiles[1]!.id}"]`);
    const b = board(page).locator(`a[data-tile-id="${homeTiles[2]!.id}"]`);
    await a.hover();
    await expect.poll(() => accentOf(page)).toBe(hue(homeTiles[1]!.hue).deep.toUpperCase());
    await b.hover();
    await expect.poll(() => accentOf(page)).toBe(hue(homeTiles[2]!.hue).deep.toUpperCase());
    const seen = await page.evaluate(() => (window as unknown as { __accents: string[] }).__accents);
    expect(seen).not.toContain('#2C6598');
  });

  test('touch: pointerdown sets the accent before the tap navigates', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 800 } });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForLoadState('load');
    const tile = homeTiles[5]!; // Food Additives (amber)
    const link = board(page).locator(`a[data-tile-id="${tile.id}"]`);
    await link.scrollIntoViewIfNeeded();
    await link.dispatchEvent('pointerdown', { pointerType: 'touch', bubbles: true, isPrimary: true });
    // The accent follows right after the press is painted (well before a tap navigates).
    await expect.poll(() => accentOf(page), { timeout: 1000 }).toBe(hue(tile.hue).deep.toUpperCase());
    expect(await page.evaluate(() => location.pathname)).toBe('/');
    await context.close();
  });
});
