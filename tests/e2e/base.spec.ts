import { expect, test } from '@playwright/test';
import { collectConsole, hasHorizontalScroll } from '../helpers';

test.describe('base styles', () => {
  test('body ink colour, IBM Plex Sans on the h1, focus ring, no console errors', async ({ page }) => {
    const log = collectConsole(page);
    await page.goto('/');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(15, 27, 45)');

    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    const family = await h1.evaluate((el) => getComputedStyle(el).fontFamily);
    expect(family).toMatch(/plex ?sans/i);
    // The self-hosted font file is actually loaded and used (not just named).
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
    });
    expect(loaded.join(' ')).toMatch(/plex ?sans/i);

    // :focus-visible outline is 3 px solid on a link reached by keyboard.
    await page.keyboard.press('Tab'); // skip link
    await page.keyboard.press('Tab'); // logo link
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const cs = getComputedStyle(el);
      return { tag: el.tagName, width: cs.outlineWidth, style: cs.outlineStyle, visible: el.matches(':focus-visible') };
    });
    expect(outline).toEqual({ tag: 'A', width: '3px', style: 'solid', visible: true });
    log.expectClean();
  });

  test('reduced motion collapses transitions to <= 0.01 s', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const durations = await page.evaluate(() => {
      const probe = document.createElement('a');
      probe.href = '#';
      probe.style.transition = 'color 2s linear';
      probe.style.animation = 'none 3s';
      document.body.appendChild(probe);
      const cs = getComputedStyle(probe);
      const header = getComputedStyle(document.querySelector('header')!);
      return [cs.transitionDuration, cs.animationDuration, header.transitionDuration, getComputedStyle(document.documentElement).scrollBehavior];
    });
    const seconds = (v: string) => Math.max(...v.split(',').map((p) => (p.trim().endsWith('ms') ? parseFloat(p) / 1000 : parseFloat(p))));
    expect(seconds(durations[0]!)).toBeLessThanOrEqual(0.01);
    expect(seconds(durations[1]!)).toBeLessThanOrEqual(0.01);
    expect(seconds(durations[2]!)).toBeLessThanOrEqual(0.01);
    expect(durations[3]).toBe('auto');
  });

  test('no horizontal scroll at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    expect(await hasHorizontalScroll(page)).toBe(false);
  });
});
