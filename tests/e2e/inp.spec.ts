import { expect, test } from '@playwright/test';
import { interactions, observeInteractions, throttleCpu } from '../helpers';

// Lab proxy for INP (budget B5): Event Timing API under 4x CPU throttling. Every interaction
// (tab through 10 tiles, open and close the menus) must finish within 200 ms.
// @perf: run alone (npm run test:e2e runs this project with one worker). Timing under CPU throttling
// is meaningless while other browsers compete for the same cores.
test('@perf home: tabbing through 10 tiles and using the menus stays under 200 ms per interaction at 4x CPU throttling', async ({ page }) => {
  await observeInteractions(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?no3d=1');
  await page.waitForLoadState('load');
  await throttleCpu(page, 4);
  await page.locator('#board a[data-tile-id]').first().focus();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(60);
  }
  for (const name of ['Markets', 'Chemistries', 'Company']) {
    const button = page.getByRole('button', { name });
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  }
  await page.waitForTimeout(400);
  const events = await interactions(page);
  expect(events.length).toBeGreaterThan(10);
  const worst = Math.max(...events.map((e) => e.duration));
  test.info().annotations.push({ type: 'max-interaction-ms', description: String(worst) });
  expect(worst, JSON.stringify(events.filter((e) => e.duration >= 200))).toBeLessThan(200);
});

test('@perf mobile menu and contact form interactions stay under 200 ms at 4x CPU throttling', async ({ page }) => {
  await observeInteractions(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/contact/');
  await page.waitForLoadState('load');
  await throttleCpu(page, 4);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('dialog', { name: 'Menu' }).locator('summary').first().click();
  await page.keyboard.press('Escape');
  await page.locator('#field-name').click();
  await page.keyboard.type('Test', { delay: 30 });
  await page.locator('#field-country').selectOption('IN');
  await page.locator('#field-consent').check();
  await page.waitForTimeout(400);
  const events = await interactions(page);
  const worst = Math.max(...events.map((e) => e.duration));
  expect(worst, JSON.stringify(events.filter((e) => e.duration >= 200))).toBeLessThan(200);
});
