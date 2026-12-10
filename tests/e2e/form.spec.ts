import { expect, test, type Page } from '@playwright/test';
import { collectConsole } from '../helpers';

const fill = async (page: Page) => {
  await page.getByLabel('Product enquiry').check();
  await page.getByLabel('Market or chemistry').selectOption('chemistry:peg');
  await page.getByLabel('Product name, trade name or CAS number').fill('PEG 400');
  await page.getByLabel('Your requirement').fill('Test enquiry from the automated suite: 2 MT of PEG 400 per month in 200 kg drums.');
  await page.getByLabel('Full name').fill('Test Buyer');
  await page.locator('#field-company').fill('Example Formulations GmbH');
  await page.getByLabel('Business e-mail').fill('buyer@example.com');
  await page.getByLabel('Country').selectOption('DE');
  await page.getByLabel(/I agree that Matangi Industries may use these details/).check();
};

test.describe('enquiry form @client', () => {
  test('every field has a visible label; consent is unticked by default; honeypot is out of reach', async ({ page }) => {
    await page.goto('/contact/');
    const form = page.locator('#enquiry-form');
    const controls = form.locator('input:not([type="hidden"]), select, textarea');
    const unlabelled = await controls.evaluateAll((els) =>
      els
        .filter((el) => !(el as HTMLElement).closest('[aria-hidden="true"]') && !(el as HTMLElement).closest('.cf-turnstile, [class*="turnstile"]'))
        .filter((el) => {
          const input = el as HTMLInputElement;
          const label = input.labels?.[0];
          return !label || !label.textContent?.trim() || label.getBoundingClientRect().height === 0;
        })
        .map((el) => (el as HTMLInputElement).name),
    );
    expect(unlabelled).toEqual([]);
    await expect(form.locator('legend')).toContainText('What is your enquiry about?');
    await expect(page.getByLabel(/I agree that Matangi Industries/)).not.toBeChecked();
    await expect(form.locator('input[name="enquiryType"]:checked')).toHaveCount(0);
    const honeypot = form.locator('input[name="website"]');
    await expect(honeypot).toHaveAttribute('tabindex', '-1');
    await expect(honeypot).toHaveAttribute('autocomplete', 'off');
    expect(await honeypot.evaluate((el) => !!el.closest('[aria-hidden="true"]'))).toBe(true);
  });

  test('empty submit shows an error summary with links that focus the fields; aria-invalid is set', async ({ page }) => {
    const log = collectConsole(page);
    await page.goto('/contact/');
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    const summary = page.getByTestId('error-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    await expect(summary).toHaveAttribute('role', 'alert');
    await expect(summary.getByRole('heading')).toHaveText('Please fix 7 problems');
    await expect(summary.locator('a')).toHaveCount(7);

    for (const name of ['message', 'name', 'company', 'email', 'country', 'consent']) {
      await expect(page.locator(`#field-${name}`)).toHaveAttribute('aria-invalid', 'true');
      const describedBy = await page.locator(`#field-${name}`).getAttribute('aria-describedby');
      expect(describedBy).toContain(`field-${name}-error`);
      await expect(page.locator(`#field-${name}-error`)).toBeVisible();
    }
    await summary.getByRole('link', { name: /Business e-mail/ }).click();
    await expect(page.locator('#field-email')).toBeFocused();
    await summary.getByRole('link', { name: /What is your enquiry about/ }).click();
    await expect(page.locator('#field-enquiryType-product')).toBeFocused();

    // After a failed submit a field is re-validated on blur.
    await page.locator('#field-email').fill('buyer@example.com');
    await page.locator('#field-email').blur();
    await expect(page.locator('#field-email')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(summary.locator('a')).toHaveCount(6);
    log.expectClean();
  });

  test('?interest= preselects the chemistry, market or enquiry type', async ({ page }) => {
    await page.goto('/contact/?interest=chemistry:peg');
    await expect(page.getByLabel('Market or chemistry')).toHaveValue('chemistry:peg');
    await expect(page.locator('#field-interest option:checked')).toHaveText('Polyethylene Glycol (PEG)');
    await expect(page.getByLabel('Product enquiry')).toBeChecked();
    await page.goto('/contact/?interest=market:agrochemicals:emulsifiers');
    await expect(page.getByLabel('Market or chemistry')).toHaveValue('market:agrochemicals');
    await page.goto('/contact/?interest=custom-synthesis');
    await expect(page.getByLabel('Custom synthesis project')).toBeChecked();
    await page.goto('/contact/?interest=%3Cscript%3E');
    await expect(page.getByLabel('Market or chemistry')).toHaveValue('');
  });

  test('CTA links on chemistry and market pages carry the interest', async ({ page }) => {
    await page.goto('/chemistry/peg/');
    await page.getByRole('link', { name: 'Get a quote' }).click();
    await expect(page).toHaveURL(/\/contact\/\?interest=chemistry:peg$/);
    await expect(page.getByLabel('Market or chemistry')).toHaveValue('chemistry:peg');
  });
});

test.describe('enquiry form @server', () => {
  // Runs against `next start` with EMAIL_PROVIDER=mock and Cloudflare's published Turnstile test
  // keys (site key 1x00000000000000000000AA always passes). No real e-mail is ever sent.
  test('valid enquiry: success panel with focus on its heading and a reference; nothing goes to Resend', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => {
      const url = new URL(r.url());
      // blob: and data: URLs (Turnstile's own worker) are not network requests.
      if (/^https?:$/.test(url.protocol) && url.hostname !== 'localhost') external.push(url.hostname);
    });
    await page.goto('/contact/');
    await fill(page);
    // Turnstile test widget issues its token a moment after it renders.
    await page.waitForFunction(() => document.querySelector('#enquiry-form [name="cf-turnstile-response"]')?.getAttribute('value'), null, { timeout: 20_000 });
    await page.waitForTimeout(3200); // stay above the 3 s minimum fill time
    const [response] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/enquiry/') && r.request().method() === 'POST'), page.getByRole('button', { name: 'Send enquiry' }).click()]);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.reference).toMatch(/^ENQ-\d{8}-[A-Z0-9]{6}$/);

    const success = page.getByTestId('enquiry-success');
    await expect(success).toBeVisible();
    await expect(success.getByRole('heading')).toHaveText('Thank you — your enquiry has been sent.');
    await expect(success.getByRole('heading')).toBeFocused();
    await expect(success).toContainText(body.reference);
    await expect(page.locator('#enquiry-form')).toHaveCount(0);

    expect(external.filter((h) => h.includes('resend'))).toEqual([]);
    // The only third party contacted is Cloudflare Turnstile (the spam check).
    expect([...new Set(external)].filter((h) => h !== 'challenges.cloudflare.com')).toEqual([]);
  });

  test('the API rejects other methods, invalid data and a foreign origin', async ({ request }) => {
    expect((await request.get('/api/enquiry/')).status()).toBe(405);
    const invalid = await request.post('/api/enquiry/', { data: { name: 'x' } });
    expect(invalid.status()).toBe(422);
    expect((await invalid.json()).fields.email).toBeTruthy();
    const foreign = await request.post('/api/enquiry/', { data: {}, headers: { Origin: 'https://evil.example' } });
    expect(foreign.status()).toBe(403);
  });
});
