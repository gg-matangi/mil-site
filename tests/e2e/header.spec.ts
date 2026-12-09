import { expect, test } from '@playwright/test';
import { collectConsole } from '../helpers';

test.describe('site chrome', () => {
  test('skip link is the first tab stop and moves focus to main', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const first = page.locator(':focus');
    await expect(first).toHaveText('Skip to main content');
    await expect(first).toHaveAttribute('href', '#main');
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('Markets panel: Enter and Space toggle aria-expanded, Esc closes and refocuses the button', async ({ page }) => {
    const log = collectConsole(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Markets' });
    const panel = page.locator('#nav-panel-markets');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();

    // Hover alone never opens a panel.
    await button.hover();
    await page.waitForTimeout(400);
    await expect(button).toHaveAttribute('aria-expanded', 'false');

    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expect(panel.locator('a[data-tile-id]')).toHaveCount(8);
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Space');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    // Tab moves into the panel (DOM order), Esc closes and returns focus to the button.
    await page.keyboard.press('Tab');
    await expect(panel.locator('a[data-tile-id]').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();

    // One panel at a time.
    await button.click();
    const chem = page.getByRole('button', { name: 'Chemistries' });
    await chem.click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(chem).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#nav-panel-chemistries a[href^="/chemistry/"]')).toHaveCount(28);
    log.expectClean();
  });

  test('mobile menu at 375 px is a dialog with a focus trap; Esc closes and refocuses Menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto('/');
    const menuButton = page.getByRole('button', { name: 'Menu' });
    await expect(menuButton).toBeVisible();
    await expect(page.getByRole('button', { name: 'Markets' })).toBeHidden();
    await menuButton.click();
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();

    // Tab through more stops than the dialog has: focus must never leave it.
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
      expect(inside, `focus left the dialog after ${i + 1} tabs`).toBe(true);
    }
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);

    // The four department phone lines are in the menu as tel: links.
    await expect(dialog.locator('a[href^="tel:+91"]')).toHaveCount(4);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menuButton).toBeFocused();
  });

  test('footer shows 4 addresses and 4 department phone links', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    await expect(footer.locator('address')).toHaveCount(4);
    await expect(footer.locator('address').first()).toContainText('Plot no. 28, Phase-I, GIDC, Vatva');
    const phones = footer.locator('a[data-phone]');
    await expect(phones).toHaveCount(4);
    for (const href of await phones.evaluateAll((els) => els.map((e) => e.getAttribute('href')))) {
      expect(href).toMatch(/^tel:\+91\d{10}$/);
    }
    await expect(phones.first()).toContainText('Sales – Domestic');
    await expect(footer.locator('a[href="mailto:info@matangiindustries.com"]')).toHaveCount(1);
  });
});
