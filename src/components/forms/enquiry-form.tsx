'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AppLink } from '@/components/ui/app-link';
import { Button } from '@/components/ui/button';
import { defaultsFromInterest, ENQUIRY_TYPES, FIELD_ORDER, INTERESTS, type EnquiryField } from '@/lib/enquiry-fields';
import { CountrySelect } from './country-select';
import { describedBy, FieldError, FormField } from './form-field';
import styles from './forms.module.css';

type Values = {
  enquiryType: string;
  interest: string;
  product: string;
  message: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  consent: boolean;
  website: string;
};
type Errors = Partial<Record<EnquiryField, string>>;
type Status = 'idle' | 'submitting' | 'success' | 'error' | 'rate-limited' | 'verification';

const EMPTY: Values = { enquiryType: '', interest: '', product: '', message: '', name: '', company: '', email: '', phone: '', country: '', consent: false, website: '' };
const SUMMARY_LABELS: Record<string, string> = {
  enquiryType: 'What is your enquiry about?',
  interest: 'Market or chemistry',
  product: 'Product name, trade name or CAS number',
  message: 'Your requirement',
  name: 'Full name',
  company: 'Company',
  email: 'Business e-mail',
  phone: 'Phone',
  country: 'Country',
  consent: 'Agreement',
};
/** The 36-option select is memoised: typing in another field must not re-render it. */
const InterestSelect = memo(function InterestSelect({
  value,
  onChange,
  onBlur,
  invalid,
  describedBy: described,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid: boolean;
  describedBy?: string;
}) {
  return (
    <select id="field-interest" name="interest" className={styles.control} value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} aria-invalid={invalid || undefined} aria-describedby={described}>
      <option value="">Not sure</option>
      {['Markets', 'Chemistries'].map((group) => (
        <optgroup key={group} label={group}>
          {INTERESTS.filter((i) => i.group === group).map((i) => (
            <option key={i.value} value={i.value}>
              {i.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
});

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/**
 * Enquiry form (plan/09 §2). Validation uses the same zod schema as the server, on submit and then
 * on blur. Errors: a summary with links to the fields plus a message under each field. Sends JSON
 * to /api/enquiry; without JavaScript the form posts normally and the server redirects.
 * Spam protection: Cloudflare Turnstile (loaded only here), a honeypot field and a minimum fill time.
 */
export function EnquiryForm({ turnstileSiteKey, generalEmail, nextText }: { turnstileSiteKey: string; generalEmail: string; nextText?: string }) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [reference, setReference] = useState('');
  const [attempted, setAttempted] = useState(false);
  const startedAt = useRef(0);
  const token = useRef('');
  const widgetId = useRef<string | undefined>(undefined);
  const turnstileBox = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  // Defaults from CTA links (?interest=chemistry:peg). Read in the browser only: the page stays static.
  useEffect(() => {
    startedAt.current = Date.now();
    const preset = defaultsFromInterest(new URLSearchParams(window.location.search).get('interest'));
    if (preset.interest || preset.enquiryType) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time defaults from the URL after hydration
      setValues((v) => ({ ...v, interest: preset.interest || v.interest, enquiryType: preset.enquiryType || v.enquiryType }));
    }
  }, []);

  // Turnstile widget: script requested only when this form is on the page.
  useEffect(() => {
    if (!turnstileSiteKey) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !window.turnstile || !turnstileBox.current || widgetId.current) return;
      widgetId.current = window.turnstile.render(turnstileBox.current, {
        sitekey: turnstileSiteKey,
        callback: (t: string) => {
          token.current = t;
        },
        'expired-callback': () => {
          token.current = '';
        },
        'error-callback': () => {
          token.current = '';
        },
      });
    };
    if (window.turnstile) mount();
    else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SRC}"]`);
      if (!script) {
        script = document.createElement('script');
        script.src = TURNSTILE_SRC;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', mount);
    }
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* widget already gone */
        }
      }
      widgetId.current = undefined;
    };
  }, [turnstileSiteKey]);

  useEffect(() => {
    if (status === 'success') successRef.current?.focus();
  }, [status]);

  // After a failed submit, focus moves to the error summary once it is in the DOM.
  const focusSummary = useRef(false);
  useEffect(() => {
    if (focusSummary.current && summaryRef.current) {
      focusSummary.current = false;
      summaryRef.current.focus();
    }
  }, [errors]);

  const set = useCallback(<K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value })), []);
  const setInterest = useCallback((value: string) => set('interest', value), [set]);
  const setCountry = useCallback((value: string) => set('country', value), [set]);
  // Latest values for the blur handlers, which stay stable so memoised fields do not re-render.
  const latest = useRef({ values, attempted });
  useEffect(() => {
    latest.current = { values, attempted };
  });

  // The zod schema (shared with the server) is a separate chunk: it is requested when the visitor
  // first touches the form, so it is not part of the page's initial JavaScript.
  const loadSchema = useCallback(() => import('@/lib/enquiry-schema'), []);
  const validate = useCallback(
    async (v: Values): Promise<Errors> => {
      const { validateEnquiry } = await loadSchema();
      const result = validateEnquiry({ ...v, startedAt: startedAt.current });
      return result.ok ? {} : result.errors;
    },
    [loadSchema],
  );

  // After a failed submit, a field is re-checked when the visitor leaves it.
  const blurHandlers = useMemo(() => {
    const make = (field: EnquiryField) => async () => {
      if (!latest.current.attempted) return;
      const next = await validate(latest.current.values);
      setErrors((current) => ({ ...current, [field]: next[field] }));
    };
    return Object.fromEntries(FIELD_ORDER.map((field) => [field, make(field)])) as Record<EnquiryField, () => Promise<void>>;
  }, [validate]);
  const onBlur = (field: EnquiryField) => blurHandlers[field];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    const found = await validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStatus('idle');
      focusSummary.current = true;
      return;
    }
    setStatus('submitting');
    try {
      const res = await fetch('/api/enquiry/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          startedAt: startedAt.current,
          referrerPath: window.location.pathname,
          'cf-turnstile-response': token.current,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; reference?: string; fields?: Errors };
      if (res.ok && data.ok) {
        setReference(data.reference ?? '');
        setStatus('success');
        window.dispatchEvent(new CustomEvent('matangi:enquiry-submitted', { detail: { enquiryType: values.enquiryType, interest: values.interest } }));
        return;
      }
      if (res.status === 422 && data.fields) {
        setErrors(data.fields);
        setStatus('idle');
        focusSummary.current = true;
        return;
      }
      if (res.status === 429) setStatus('rate-limited');
      else if (res.status === 403) setStatus('verification');
      else setStatus('error');
    } catch {
      setStatus('error');
    }
    // A used or failed token cannot be sent twice.
    token.current = '';
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }

  if (status === 'success') {
    return (
      <div className={styles.success} data-testid="enquiry-success">
        <h3 ref={successRef} tabIndex={-1}>
          Thank you — your enquiry has been sent.
        </h3>
        {nextText ? <p>{nextText}</p> : null}
        {reference ? (
          <p>
            Your reference: <span className={styles.reference}>{reference}</span>
          </p>
        ) : null}
      </div>
    );
  }

  const errorFields = FIELD_ORDER.filter((f) => errors[f]);
  const submitting = status === 'submitting';
  const inputProps = (field: Exclude<keyof Values, 'consent'>, id: string, hint?: string) => ({
    id,
    name: field,
    className: styles.control,
    value: values[field],
    onBlur: onBlur(field as EnquiryField),
    'aria-invalid': errors[field as EnquiryField] ? (true as const) : undefined,
    'aria-describedby': describedBy(id, hint, errors[field as EnquiryField]),
  });
  const messageHint = 'Quantity, packaging, destination, application…';
  const phoneHint = 'With country code, for example +91 98765 43210.';

  return (
    <form id="enquiry-form" className={styles.form} method="post" action="/api/enquiry/" noValidate onSubmit={onSubmit} onFocus={() => void loadSchema()} aria-label="Enquiry form">
      <noscript>
        <p className={styles.notice}>
          This form needs JavaScript for its spam check. If JavaScript is switched off, please write to <a href={`mailto:${generalEmail}`}>{generalEmail}</a>.
        </p>
      </noscript>

      {errorFields.length > 0 ? (
        <div ref={summaryRef} className={styles.summary} role="alert" tabIndex={-1} data-testid="error-summary">
          <h3>{errorFields.length === 1 ? 'Please fix 1 problem' : `Please fix ${errorFields.length} problems`}</h3>
          <ul>
            {errorFields.map((field) => (
              <li key={field}>
                <a
                  href={`#field-${field}`}
                  onClick={(e) => {
                    e.preventDefault();
                    const target = document.getElementById(field === 'enquiryType' ? 'field-enquiryType-product' : `field-${field}`);
                    target?.focus();
                    target?.scrollIntoView({ block: 'center' });
                  }}
                >
                  {SUMMARY_LABELS[field]}: {errors[field]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {status === 'error' ? (
        <p className={styles.notice} role="alert">
          We couldn&apos;t send your enquiry. Please try again or e-mail <a href={`mailto:${generalEmail}`}>{generalEmail}</a>. What you typed is still here.
        </p>
      ) : null}
      {status === 'rate-limited' ? (
        <p className={styles.notice} role="alert">
          Too many attempts, please wait a minute and try again.
        </p>
      ) : null}
      {status === 'verification' ? (
        <p className={styles.notice} role="alert">
          The spam check did not finish. Wait a moment for the check below the form, then send again. If it keeps failing, e-mail{' '}
          <a href={`mailto:${generalEmail}`}>{generalEmail}</a>.
        </p>
      ) : null}

      <fieldset className={styles.group} id="field-enquiryType" aria-describedby={errors.enquiryType ? 'field-enquiryType-error' : undefined}>
        <legend>
          What is your enquiry about? <span className={styles.tag}>(required)</span>
        </legend>
        <div className={styles.choices}>
          {ENQUIRY_TYPES.map((type) => (
            <label key={type.value} className={styles.choice}>
              <input
                type="radio"
                id={`field-enquiryType-${type.value}`}
                name="enquiryType"
                value={type.value}
                checked={values.enquiryType === type.value}
                onChange={() => set('enquiryType', type.value)}
                onBlur={onBlur('enquiryType')}
                required
              />
              <span>{type.label}</span>
            </label>
          ))}
        </div>
        <FieldError id="field-enquiryType" error={errors.enquiryType} />
      </fieldset>

      <div className={styles.row}>
        <FormField id="field-interest" label="Market or chemistry" error={errors.interest}>
          <InterestSelect value={values.interest} onChange={setInterest} onBlur={onBlur('interest')} invalid={Boolean(errors.interest)} describedBy={describedBy('field-interest', undefined, errors.interest)} />
        </FormField>
        <FormField id="field-product" label="Product name, trade name or CAS number" error={errors.product}>
          <input type="text" maxLength={200} {...inputProps('product', 'field-product')} onChange={(e) => set('product', e.target.value)} />
        </FormField>
      </div>

      <FormField id="field-message" label="Your requirement" hint={messageHint} error={errors.message} required>
        <textarea rows={6} required {...inputProps('message', 'field-message', messageHint)} onChange={(e) => set('message', e.target.value)} />
      </FormField>

      <div className={styles.row}>
        <FormField id="field-name" label="Full name" error={errors.name} required>
          <input type="text" autoComplete="name" required {...inputProps('name', 'field-name')} onChange={(e) => set('name', e.target.value)} />
        </FormField>
        <FormField id="field-company" label="Company" error={errors.company} required>
          <input type="text" autoComplete="organization" required {...inputProps('company', 'field-company')} onChange={(e) => set('company', e.target.value)} />
        </FormField>
      </div>

      <div className={styles.row}>
        <FormField id="field-email" label="Business e-mail" error={errors.email} required>
          <input type="email" autoComplete="email" inputMode="email" required {...inputProps('email', 'field-email')} onChange={(e) => set('email', e.target.value)} />
        </FormField>
        <FormField id="field-phone" label="Phone" hint={phoneHint} error={errors.phone}>
          <input type="tel" autoComplete="tel" inputMode="tel" {...inputProps('phone', 'field-phone', phoneHint)} onChange={(e) => set('phone', e.target.value)} />
        </FormField>
      </div>

      <FormField id="field-country" label="Country" error={errors.country} required>
        <CountrySelect
          id="field-country"
          value={values.country}
          onChange={setCountry}
          onBlur={onBlur('country')}
          invalid={Boolean(errors.country)}
          describedBy={describedBy('field-country', undefined, errors.country)}
        />
      </FormField>

      {/* Honeypot: real visitors never see or reach this field. */}
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor="field-website">Leave this field empty</label>
        <input type="text" id="field-website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set('website', e.target.value)} />
      </div>

      <div className={styles.field}>
        <label className={styles.consent} htmlFor="field-consent">
          <input
            type="checkbox"
            id="field-consent"
            name="consent"
            checked={values.consent}
            onChange={(e) => set('consent', e.target.checked)}
            onBlur={onBlur('consent')}
            required
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? 'field-consent-error' : undefined}
          />
          <span>
            I agree that Matangi Industries may use these details to respond to my enquiry, as described in the <AppLink href="/privacy-policy/">Privacy policy</AppLink>.{' '}
            <span className={styles.tag}>(required)</span>
          </span>
        </label>
        <FieldError id="field-consent" error={errors.consent} />
      </div>

      {turnstileSiteKey ? <div ref={turnstileBox} className={styles.turnstile} /> : null}

      <div className={styles.actions}>
        <Button type="submit" variant="cta" loading={submitting} disabled={submitting} icon={submitting ? undefined : 'arrow-right'}>
          {submitting ? 'Sending…' : 'Send enquiry'}
        </Button>
      </div>
    </form>
  );
}
