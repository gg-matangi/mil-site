import { expect, test, type Page } from '@playwright/test';
import { collectConsole } from '../helpers';

function watchThirdParties(page: Page) {
  const hosts: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && url.hostname !== 'localhost') hosts.push(url.hostname);
  });
  return hosts;
}

test.describe('default configuration (production build)', () => {
  test('no banner, no cookie button, and no third-party request on any template', async ({ page }) => {
    const log = collectConsole(page);
    const hosts = watchThirdParties(page);
    for (const url of ['/', '/industry/agrochemicals/', '/chemistry/peg/', '/blog/', '/privacy-policy/']) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await expect(page.getByTestId('consent-banner')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Cookie settings' })).toHaveCount(0);
    }
    // Local and test builds load nothing from other hosts. (On the Vercel production deployment the
    // only addition is Vercel's own cookieless analytics script.)
    expect(hosts).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toBe('');
    expect(await page.evaluate(() => localStorage.getItem('matangi:consent'))).toBeNull();
    log.expectClean();
  });
});

test.describe('with a consent tool configured @hooks', () => {
  // The test build sets NEXT_PUBLIC_GA4_ID=G-TEST000000. Requests to Google are answered locally.
  const gtm = /googletagmanager\.com|google-analytics\.com/;
  async function stubGoogle(page: Page) {
    const seen: string[] = [];
    await page.route(gtm, (route) => {
      seen.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' });
    });
    return seen;
  }

  test('banner: equal buttons, nothing loads before Accept, loads after Accept', async ({ page }) => {
    const seen = await stubGoogle(page);
    await page.goto('/');
    const banner = page.getByRole('region', { name: 'Cookie choices' });
    await expect(banner).toBeVisible();
    const accept = banner.getByRole('button', { name: 'Accept analytics' });
    const reject = banner.getByRole('button', { name: 'Reject' });
    const [a, r] = [await accept.boundingBox(), await reject.boundingBox()];
    expect(Math.round(a!.width)).toBe(Math.round(r!.width));
    expect(Math.round(a!.height)).toBe(Math.round(r!.height));
    expect(await accept.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(await reject.evaluate((el) => getComputedStyle(el).backgroundColor));
    // The banner does not block the page: content behind it stays usable.
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(800);
    expect(seen).toEqual([]);

    // Settings: nothing is pre-ticked.
    await banner.getByRole('button', { name: 'Settings' }).click();
    await expect(banner.getByRole('checkbox')).toHaveCount(1);
    await expect(banner.getByRole('checkbox').first()).not.toBeChecked();

    await accept.click();
    await expect(banner).toBeHidden();
    await expect.poll(() => seen.some((u) => u.includes('googletagmanager.com/gtag/js?id=G-TEST000000'))).toBe(true);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('matangi:consent')!));
    expect(stored.version).toBe(1);
    expect(stored.choices).toEqual({ ga4: true });
  });

  test('Reject persists across reload; footer "Cookie settings" reopens the choices', async ({ page }) => {
    const seen = await stubGoogle(page);
    await page.goto('/about/');
    const banner = page.getByTestId('consent-banner');
    await banner.getByRole('button', { name: 'Reject' }).click();
    await expect(banner).toBeHidden();
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(banner).toHaveCount(0);
    expect(seen).toEqual([]);

    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('checkbox').first()).not.toBeChecked();
    await banner.getByRole('checkbox').first().check();
    await banner.getByRole('button', { name: 'Save my choices' }).click();
    await expect.poll(() => seen.length).toBeGreaterThan(0);
  });

  test('keyboard: the banner buttons are reachable and operable', async ({ page }) => {
    await stubGoogle(page);
    await page.goto('/contact/');
    const banner = page.getByTestId('consent-banner');
    await banner.getByRole('button', { name: 'Accept analytics' }).focus();
    await page.keyboard.press('Tab');
    await expect(banner.getByRole('button', { name: 'Reject' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(banner).toBeHidden();
  });
});
