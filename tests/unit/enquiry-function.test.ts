import { afterEach, describe, expect, it, vi } from 'vitest';
import { DELETE, GET, PUT } from '@/app/api/enquiry/route';
import { RESEND_ENDPOINT } from '@/lib/email-providers';
import { handleEnquiry, makeReference, routeRecipients, TURNSTILE_VERIFY_URL, type EnquiryEnv } from '@/lib/enquiry-server';
import { validEnquiry as valid } from '../fixtures/enquiry';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);
const env: EnquiryEnv = {
  TURNSTILE_SECRET_KEY: 'test-secret',
  EMAIL_PROVIDER: 'mock',
  ENQUIRY_FROM: 'website@example.test',
  ENQUIRY_TO_DEFAULT: 'default@example.test',
  ENQUIRY_TO_DOMESTIC: 'domestic@example.test',
  ENQUIRY_TO_EXPORT: 'export@example.test',
};
const body = (over: Record<string, unknown> = {}) => ({ ...valid, startedAt: NOW - 20_000, 'cf-turnstile-response': 'token', ...over });
const post = (data: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost:8788/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:8788', ...headers }, body: typeof data === 'string' ? data : JSON.stringify(data) });

/** fetch mock: Turnstile answers `turnstileOk`; every call is recorded. */
function mockFetch(turnstileOk = true) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const impl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url === TURNSTILE_VERIFY_URL) return new Response(JSON.stringify({ success: turnstileOk }), { status: 200 });
    if (url === RESEND_ENDPOINT) return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
    return new Response('not found', { status: 404 });
  });
  return { impl: impl as unknown as typeof fetch, calls };
}
const run = (req: Request, f = mockFetch(), e: EnquiryEnv = env) => handleEnquiry(req, { env: e, fetchImpl: f.impl, now: () => NOW, random: () => 0 });

afterEach(() => vi.restoreAllMocks());

describe('POST /api/enquiry', () => {
  it('valid enquiry -> 200 with a reference; mock provider called once with the routed recipient; nothing sent to Resend', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const f = mockFetch();
    const res = await run(post(body()), f);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, reference: 'ENQ-20261209-AAAAAA' });
    expect(f.calls.map((c) => c.url)).toEqual([TURNSTILE_VERIFY_URL]);
    const mockLines = info.mock.calls.map((c) => String(c[0])).filter((l) => l.startsWith('[enquiry:mock]'));
    expect(mockLines).toHaveLength(1);
    expect(mockLines[0]).toContain('to=export@example.test');
    // Logs carry no personal data and no secret.
    const all = info.mock.calls.flat().join(' ');
    expect(all).not.toContain('buyer@example.com');
    expect(all).not.toContain('test-secret');
  });

  it('routes India to the domestic address and copies custom-synthesis enquiries to the default address', () => {
    expect(routeRecipients({ country: 'IN', enquiryType: 'product' }, env)).toEqual({ to: ['domestic@example.test'], cc: [] });
    expect(routeRecipients({ country: 'US', enquiryType: 'custom-synthesis' }, env)).toEqual({ to: ['export@example.test'], cc: ['default@example.test'] });
    expect(routeRecipients({ country: 'US', enquiryType: 'product' }, { ENQUIRY_TO_DEFAULT: 'default@example.test' })).toEqual({ to: ['default@example.test'], cc: [] });
  });

  it('EMAIL_PROVIDER=resend -> one call to the Resend API with reply-to, subject and bearer key', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const f = mockFetch();
    const res = await run(post(body({ country: 'IN' })), f, { ...env, EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_test_key' });
    expect(res.status).toBe(200);
    const resend = f.calls.filter((c) => c.url === RESEND_ENDPOINT);
    expect(resend).toHaveLength(1);
    const sent = JSON.parse(String(resend[0]!.init!.body));
    expect(sent.to).toEqual(['domestic@example.test']);
    expect(sent.reply_to).toBe('buyer@example.com');
    expect(sent.subject).toBe('[Website enquiry] Product enquiry – Example Formulations GmbH (India)');
    expect(sent.text).toContain('Reference: ENQ-20261209-AAAAAA');
    expect((resend[0]!.init!.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    expect(JSON.stringify(await res.json())).not.toContain('re_test_key');
  });

  it('honeypot filled -> 200 with the success shape, provider not called, Turnstile not called', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const f = mockFetch();
    const res = await run(post(body({ website: 'https://spam.example' })), f);
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(f.calls).toHaveLength(0);
    expect(info.mock.calls.map((c) => String(c[0])).some((l) => l.startsWith('[enquiry:mock]'))).toBe(false);
  });

  it('submitted in under 3 seconds -> looks successful, nothing sent', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const f = mockFetch();
    const res = await run(post(body({ startedAt: NOW - 1500 })), f);
    expect(res.status).toBe(200);
    expect(f.calls).toHaveLength(0);
  });

  it('failed or missing Turnstile token -> 403, nothing sent', async () => {
    const bad = mockFetch(false);
    expect((await run(post(body()), bad)).status).toBe(403);
    expect(bad.calls.some((c) => c.url === RESEND_ENDPOINT)).toBe(false);
    const missing = mockFetch(true);
    const res = await run(post(body({ 'cf-turnstile-response': '' })), missing);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ ok: false, error: 'verification' });
  });

  it('invalid data -> 422 with field messages, before any outbound call', async () => {
    const f = mockFetch();
    const res = await run(post(body({ email: 'nope', message: 'short' })), f);
    expect(res.status).toBe(422);
    const data = await res.json();
    expect(data.error).toBe('validation');
    expect(Object.keys(data.fields).sort()).toEqual(['email', 'message']);
    expect(f.calls).toHaveLength(0);
  });

  it('GET, PUT and DELETE -> 405 with Allow: POST', async () => {
    for (const handler of [GET, PUT, DELETE]) {
      const res = handler();
      expect(res.status).toBe(405);
      expect(res.headers.get('Allow')).toBe('POST');
    }
    expect((await run(new Request('http://localhost:8788/api/enquiry', { method: 'GET' }))).status).toBe(405);
  });

  it('abuse guards: body over 20 KB -> 413, foreign Origin -> 403, wrong content type -> 415, broken JSON -> 400', async () => {
    expect((await run(post(body({ message: 'x'.repeat(21 * 1024) })))).status).toBe(413);
    expect((await run(post(body(), { Origin: 'https://evil.example' }))).status).toBe(403);
    expect((await run(post(body(), { 'Content-Type': 'text/plain' }))).status).toBe(415);
    expect((await run(post('{not json'))).status).toBe(400);
  });

  it('accepts the production origin from NEXT_PUBLIC_SITE_URL', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const res = await run(post(body(), { Origin: 'https://www.matangiindustries.com' }), mockFetch(), { ...env, NEXT_PUBLIC_SITE_URL: 'https://www.matangiindustries.com' });
    expect(res.status).toBe(200);
  });

  it('classic form post (no JavaScript) -> 303 to the thank-you page, or back to the form on error', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const form = (data: Record<string, string>) =>
      new Request('http://localhost:8788/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'http://localhost:8788' }, body: new URLSearchParams(data).toString() });
    const fields = Object.fromEntries(Object.entries(body({ consent: 'on' })).map(([k, v]) => [k, String(v)]));
    const ok = await run(form(fields));
    expect(ok.status).toBe(303);
    expect(ok.headers.get('Location')).toBe('http://localhost:8788/contact/thank-you/');
    const bad = await run(form({ ...fields, email: 'nope' }));
    expect(bad.status).toBe(303);
    expect(bad.headers.get('Location')).toBe('http://localhost:8788/contact/?error=validation#enquiry-form');
  });

  it('production without a Turnstile secret or with resend but no key -> 500 not-configured, nothing sent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const f = mockFetch();
    expect((await run(post(body()), f, { VERCEL_ENV: 'production', EMAIL_PROVIDER: 'mock' })).status).toBe(500);
    expect((await run(post(body()), f, { ...env, EMAIL_PROVIDER: 'resend' })).status).toBe(500);
    expect(f.calls.some((c) => c.url === RESEND_ENDPOINT)).toBe(false);
  });

  it('reference id uses the India date', () => {
    expect(makeReference(Date.UTC(2026, 11, 9, 20, 0, 0), () => 0)).toBe('ENQ-20261210-AAAAAA');
  });
});
