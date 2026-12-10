// Server side of the enquiry form (plan/09 §2.3), written as a plain function over Request so the
// route handler stays thin and the behaviour is unit-tested without a server.
// Order: method -> size cap -> same-origin -> parse -> validate (422) -> honeypot / fill time
// (200, nothing sent) -> Turnstile (403) -> route -> send. Nothing is stored; secrets never appear
// in responses or logs.
import { providerFromEnv, type EnquiryEmail, type FetchLike } from './email-providers';
import { countryName, interestLabel, marketOf, MAX_BODY_BYTES, MIN_FILL_SECONDS, validateEnquiry, ENQUIRY_TYPES, type Enquiry } from './enquiry-schema';

export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
/** Cloudflare's published always-pass test secret: used only outside Vercel production when no secret is set. */
export const TURNSTILE_TEST_SECRET = '1x0000000000000000000000000000000AA';

export type EnquiryEnv = {
  VERCEL_ENV?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  TURNSTILE_SECRET_KEY?: string;
  EMAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  ENQUIRY_FROM?: string;
  ENQUIRY_TO_DEFAULT?: string;
  ENQUIRY_TO_DOMESTIC?: string;
  ENQUIRY_TO_EXPORT?: string;
};

type Deps = { env: EnquiryEnv; fetchImpl?: FetchLike; now?: () => number; random?: () => number };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });

export function methodNotAllowed(): Response {
  return json(405, { ok: false, error: 'method-not-allowed' }, { Allow: 'POST' });
}

/** ENQ-YYYYMMDD-XXXXXX (date in India Standard Time). */
export function makeReference(nowMs: number, random: () => number = Math.random): string {
  const ist = new Date(nowMs + 5.5 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(random() * alphabet.length)];
  return `ENQ-${ist}-${code}`;
}

export function routeRecipients(data: Pick<Enquiry, 'country' | 'enquiryType'>, env: EnquiryEnv): { to: string[]; cc: string[] } {
  const fallback = env.ENQUIRY_TO_DEFAULT?.trim();
  const routed = (marketOf(data.country) === 'domestic' ? env.ENQUIRY_TO_DOMESTIC : env.ENQUIRY_TO_EXPORT)?.trim();
  const to = routed || fallback;
  if (!to) return { to: [], cc: [] };
  const cc = data.enquiryType === 'custom-synthesis' && fallback && fallback !== to ? [fallback] : [];
  return { to: [to], cc };
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildEmail(data: Enquiry, reference: string, nowMs: number, env: EnquiryEnv): EnquiryEmail {
  const { to, cc } = routeRecipients(data, env);
  const type = ENQUIRY_TYPES.find((t) => t.value === data.enquiryType)?.label ?? data.enquiryType;
  const country = countryName(data.country);
  const when = new Date(nowMs).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const rows: [string, string][] = [
    ['Reference', reference],
    ['Enquiry type', type],
    ['Market or chemistry', interestLabel(data.interest) || 'Not specified'],
    ['Product / trade name / CAS', data.product || 'Not specified'],
    ['Name', data.name],
    ['Company', data.company],
    ['E-mail', data.email],
    ['Phone', data.phone || 'Not given'],
    ['Country', `${country} (${marketOf(data.country)})`],
    ['Sent from page', data.referrerPath || '/contact/'],
    ['Received', `${when} IST`],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nRequirement:\n${data.message}\n`;
  const html = `<table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">${rows
    .map(([k, v]) => `<tr><th align="left" style="border-bottom:1px solid #E3E7ED">${escapeHtml(k)}</th><td style="border-bottom:1px solid #E3E7ED">${escapeHtml(v)}</td></tr>`)
    .join('')}</table><p style="font-family:Arial,sans-serif;font-size:14px"><strong>Requirement</strong></p><p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${escapeHtml(data.message)}</p>`;
  return {
    from: env.ENQUIRY_FROM?.trim() || 'website@matangiindustries.com',
    to,
    cc,
    replyTo: data.email,
    subject: `[Website enquiry] ${type} – ${data.company} (${country})`,
    text,
    html,
  };
}

function sameOrigin(request: Request, env: EnquiryEnv): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // non-browser clients and some no-JS form posts send none; Turnstile still applies
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    /* ignore */
  }
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }
  if (env.NEXT_PUBLIC_SITE_URL) allowed.add(env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, ''));
  return allowed.has(origin);
}

async function verifyTurnstile(token: string, request: Request, env: EnquiryEnv, fetchImpl: FetchLike): Promise<'ok' | 'failed' | 'unconfigured'> {
  const secret = env.TURNSTILE_SECRET_KEY?.trim() || (env.VERCEL_ENV === 'production' ? '' : TURNSTILE_TEST_SECRET);
  if (!secret) return 'unconfigured';
  if (!token) return 'failed';
  const form = new URLSearchParams({ secret, response: token });
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (ip) form.set('remoteip', ip);
  try {
    const res = await fetchImpl(TURNSTILE_VERIFY_URL, { method: 'POST', body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * Handles one POST. JSON requests get JSON answers. A classic form post (no JavaScript) gets a
 * 303 redirect to the thank-you page or back to the contact page.
 */
export async function handleEnquiry(request: Request, deps: Deps): Promise<Response> {
  const { env } = deps;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? Date.now;
  if (request.method !== 'POST') return methodNotAllowed();

  const contentType = request.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const isForm = contentType.includes('application/x-www-form-urlencoded');
  const origin = (() => {
    try {
      return new URL(request.url).origin;
    } catch {
      return '';
    }
  })();
  const redirect = (path: string) => new Response(null, { status: 303, headers: { Location: `${origin}${path}`, 'Cache-Control': 'no-store' } });
  const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
    isForm ? redirect(`/contact/?error=${error}#enquiry-form`) : json(status, { ok: false, error, ...extra });

  if (!isJson && !isForm) return json(415, { ok: false, error: 'unsupported-media-type' });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too-large' });
  if (!sameOrigin(request, env)) return json(403, { ok: false, error: 'forbidden-origin' });

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return json(400, { ok: false, error: 'bad-request' });
  }
  if (new TextEncoder().encode(bodyText).length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too-large' });

  let raw: Record<string, unknown>;
  try {
    raw = isJson ? (JSON.parse(bodyText) as Record<string, unknown>) : Object.fromEntries(new URLSearchParams(bodyText));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('not an object');
  } catch {
    return fail(400, 'bad-request');
  }

  const result = validateEnquiry(raw);
  if (!result.ok) return fail(422, 'validation', { fields: result.errors });
  const data = result.data;
  const reference = makeReference(now(), deps.random);
  const accepted = () => (isForm ? redirect('/contact/thank-you/') : json(200, { ok: true, reference }));

  // Spam traps: answer exactly like a success, send nothing.
  const tooFast = data.startedAt > 0 && now() - data.startedAt < MIN_FILL_SECONDS * 1000;
  if (data.website !== '' || tooFast) {
    console.info(`[enquiry] dropped as spam (${data.website !== '' ? 'honeypot' : 'fill-time'})`);
    return accepted();
  }

  const token = String(raw['cf-turnstile-response'] ?? raw.turnstileToken ?? '');
  const turnstile = await verifyTurnstile(token, request, env, fetchImpl);
  if (turnstile === 'unconfigured') {
    console.error('[enquiry] TURNSTILE_SECRET_KEY is not set');
    return fail(500, 'not-configured');
  }
  if (turnstile === 'failed') return fail(403, 'verification');

  const provider = providerFromEnv(env, fetchImpl);
  const email = buildEmail(data, reference, now(), env);
  if (provider.name === 'misconfigured' || (provider.name === 'resend' && email.to.length === 0)) {
    console.error('[enquiry] e-mail is not configured (RESEND_API_KEY / ENQUIRY_TO_DEFAULT)');
    return fail(500, 'not-configured');
  }
  if (email.to.length === 0) email.to = ['info@matangiindustries.com'];
  const sent = await provider.send(email);
  if (!sent.ok) {
    console.error(`[enquiry] ${reference} not delivered: ${sent.error}`);
    return fail(502, 'delivery');
  }
  console.info(`[enquiry] ${reference} accepted via ${provider.name}`);
  return accepted();
}
