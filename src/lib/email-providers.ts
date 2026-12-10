// E-mail delivery behind one small interface (plan/09 §2.3 step 7).
//  - mock   (default; dev, tests, previews): logs a summary, sends nothing.
//  - resend (production): one HTTPS call to the Resend API. No SDK, no other provider.

export type EnquiryEmail = {
  from: string;
  to: string[];
  cc?: string[];
  replyTo: string;
  subject: string;
  text: string;
  html: string;
};

export type SendResult = { ok: true; id?: string } | { ok: false; error: string };
export type EmailProvider = (email: EnquiryEmail) => Promise<SendResult>;
export type FetchLike = typeof fetch;

export const RESEND_ENDPOINT = 'https://api.resend.com/emails';

/** Never sends anything. Logs recipients and subject only (no message body, no personal data). */
export const mockProvider: EmailProvider = async (email) => {
  console.info(`[enquiry:mock] not sent (EMAIL_PROVIDER=mock) to=${email.to.join(',')}${email.cc?.length ? ` cc=${email.cc.join(',')}` : ''} subject="${email.subject}"`);
  return { ok: true, id: 'mock' };
};

export function resendProvider(apiKey: string, fetchImpl: FetchLike = fetch): EmailProvider {
  return async (email) => {
    try {
      const res = await fetchImpl(RESEND_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: email.from,
          to: email.to,
          ...(email.cc?.length ? { cc: email.cc } : {}),
          reply_to: email.replyTo,
          subject: email.subject,
          text: email.text,
          html: email.html,
        }),
      });
      if (!res.ok) return { ok: false, error: `e-mail provider answered ${res.status}` };
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { ok: true, id: data.id };
    } catch {
      return { ok: false, error: 'e-mail provider unreachable' };
    }
  };
}

export type ProviderEnv = { EMAIL_PROVIDER?: string; RESEND_API_KEY?: string };

/** Picks the provider from the environment. Anything but "resend" with a key is the mock. */
export function providerFromEnv(env: ProviderEnv, fetchImpl: FetchLike = fetch): { name: 'mock' | 'resend'; send: EmailProvider } | { name: 'misconfigured'; send: null } {
  if (env.EMAIL_PROVIDER === 'resend') {
    if (!env.RESEND_API_KEY) return { name: 'misconfigured', send: null };
    return { name: 'resend', send: resendProvider(env.RESEND_API_KEY, fetchImpl) };
  }
  return { name: 'mock', send: mockProvider };
}
