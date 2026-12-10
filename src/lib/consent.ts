// Consent storage and consent-gated script loading (plan/09 §3). Nothing in this file runs unless a
// tool that needs consent is configured (GA4 or LinkedIn id set by the owner): the default site has
// only cookieless Vercel Web Analytics and shows no banner.

export type ConsentTool = { id: string; name: string; purpose: string; trackingId: string };
export type ConsentRecord = { version: number; choices: Record<string, boolean>; date: string };

export const CONSENT_KEY = 'matangi:consent';
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_DAYS = 183; // about 6 months, then the visitor is asked again
export const OPEN_EVENT = 'matangi:open-consent';

export function isFresh(record: ConsentRecord | null, now: number = Date.now()): record is ConsentRecord {
  if (!record || record.version !== CONSENT_VERSION || typeof record.choices !== 'object') return false;
  const age = now - Date.parse(record.date);
  return Number.isFinite(age) && age >= 0 && age < CONSENT_MAX_AGE_DAYS * 86_400_000;
}

export function readConsent(): ConsentRecord | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    const record = raw ? (JSON.parse(raw) as ConsentRecord) : null;
    return isFresh(record) ? record : null;
  } catch {
    return null;
  }
}

export function writeConsent(choices: Record<string, boolean>): ConsentRecord {
  const record: ConsentRecord = { version: CONSENT_VERSION, choices, date: new Date().toISOString() };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  return record;
}

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    _linkedin_partner_id?: string;
    _linkedin_data_partner_ids?: string[];
  }
}

const loaded = new Set<string>();

function addScript(src: string) {
  const script = document.createElement('script');
  script.src = src;
  script.async = true;
  document.head.appendChild(script);
}

/** Loads one tool. Called only after the visitor accepted it. Safe to call twice. */
export function loadTool(tool: ConsentTool) {
  if (loaded.has(tool.id)) return;
  loaded.add(tool.id);
  if (tool.id === 'ga4') {
    window.dataLayer = window.dataLayer ?? [];
    const gtag: Gtag = (...args) => {
      window.dataLayer!.push(args);
    };
    window.gtag = gtag;
    // Google Consent Mode v2: everything denied by default, analytics granted by this choice only.
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', tool.trackingId, { anonymize_ip: true });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tool.trackingId)}`);
  } else if (tool.id === 'linkedin-insight') {
    window._linkedin_partner_id = tool.trackingId;
    window._linkedin_data_partner_ids = [...(window._linkedin_data_partner_ids ?? []), tool.trackingId];
    addScript('https://snap.licdn.com/li.lms-analytics/insight.min.js');
  }
}

export function applyConsent(tools: ConsentTool[], record: ConsentRecord | null) {
  if (!record) return;
  for (const tool of tools) if (record.choices[tool.id] === true) loadTool(tool);
}

/** Sends the "enquiry_submitted" event (type and interest only, no personal data) to consented tools. */
export function trackEnquiry(detail: { enquiryType: string; interest: string }) {
  if (loaded.has('ga4') && window.gtag) window.gtag('event', 'enquiry_submitted', { enquiry_type: detail.enquiryType, interest: detail.interest });
}
