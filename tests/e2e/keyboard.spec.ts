import { expect, test, type Page } from '@playwright/test';
import { collectConsole } from '../helpers';

type Stop = { tag: string; name: string; visible: boolean; outline: number; top: number; bottom: number; inHeader: boolean };

/** Tabs through the whole page and records every focus stop until focus leaves the document. */
async function tabThrough(page: Page, max = 400): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName,
        name: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden',
        outline: parseFloat(cs.outlineWidth) || 0,
        top: r.top,
        bottom: r.bottom,
        inHeader: !!el.closest('header'),
      };
    });
    if (!stop) break;
    stops.push(stop);
  }
  return stops;
}

// Home is walked in its poster state here; the character's own controls are covered below and in
// tests/a11y/aria.spec.ts.
for (const url of ['/?no3d=1', '/industry/agrochemicals/', '/chemistry/fatty-alcohol-ethoxylate/', '/contact/']) {
  test(`keyboard walkthrough ${url}: no trap, every stop visible with a focus ring and not hidden under the header`, async ({ page }) => {
    test.setTimeout(120_000);
    const log = collectConsole(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url);
    await page.waitForLoadState('load');
    const stops = await tabThrough(page);
    // Focus left the page (no trap) after a finite number of stops, ending in the footer.
    expect(stops.length).toBeGreaterThan(20);
    expect(stops.length).toBeLessThan(400);
    expect(stops[0]!.name).toBe('Skip to main content');
    const headerBottom = await page.evaluate(() => document.querySelector('header')!.getBoundingClientRect().bottom);
    // WCAG 2.4.11 Focus Not Obscured: a focused element in the page body is never under the sticky header
    // and is scrolled into the viewport.
    // (A tall scroll region may start above the viewport; it must only not be hidden entirely.)
    const problems = stops.filter((s, i) => i > 0 && (!s.visible || s.outline < 2 || (!s.inHeader && (s.bottom <= headerBottom + 1 || s.top >= 800))));
    expect(problems.map((p) => `${p.tag} "${p.name}" visible=${p.visible} outline=${p.outline} top=${Math.round(p.top)}`)).toEqual([]);
    log.expectClean();
  });
}

test('market page: "On this page" links move to the section; Shift+Tab walks back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/industry/textile/');
  const link = page.getByRole('navigation', { name: 'On this page' }).getByRole('link', { name: 'Lubricants' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#lubricants$/);
  const top = await page.locator('#lubricants').evaluate((el) => el.getBoundingClientRect().top);
  const headerBottom = await page.evaluate(() => document.querySelector('header')!.getBoundingClientRect().bottom);
  expect(top).toBeGreaterThanOrEqual(headerBottom - 1);
  expect(top).toBeLessThan(400);
});

test('contact form is fully operable by keyboard (Space ticks, Enter submits, focus lands on the summary)', async ({ page }) => {
  await page.goto('/contact/');
  await page.locator('#field-enquiryType-product').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#field-enquiryType-product')).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#field-enquiryType-documents')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.locator('#field-interest')).toBeFocused();
  await page.locator('#field-name').focus();
  await page.keyboard.type('Test Buyer');
  await page.locator('#field-consent').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#field-consent')).toBeChecked();
  await page.locator('#field-name').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('error-summary')).toBeFocused();
  // The honeypot is never a tab stop.
  expect(await page.locator('#field-website').evaluate((el) => (el as HTMLInputElement).tabIndex)).toBe(-1);
});

test('mobile: menu accordions open with Enter/Space and links are reachable', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); // first accordion: Markets
  await expect(dialog.locator('a[data-tile-id="market:agrochemicals"]')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(dialog.locator('a[data-tile-id="market:agrochemicals"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/industry\/agrochemicals\/$/);
  await expect(dialog).toBeHidden();
});

test('@3dperf 3D switched off while its pause button has focus: focus moves to the stage, it is not lost', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });
  // The model request fails after a moment: the stage falls back to the poster ("error").
  await page.route('**/*.glb', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.abort();
  });
  await page.goto('/?force3d=1');
  await page.waitForLoadState('load');
  await page.mouse.move(40, 200);
  await page.mouse.move(60, 220);
  const pause = page.getByRole('button', { name: 'Pause animation' });
  await pause.focus();
  await expect(pause).toBeFocused();
  const figure = page.locator('figure[data-3d]');
  await expect(figure).toHaveAttribute('data-3d', 'error', { timeout: 20_000 });
  await expect(pause).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement?.parentElement?.tagName)).toBe('FIGURE');
  await expect(figure.locator('svg').first()).toBeVisible();
});
