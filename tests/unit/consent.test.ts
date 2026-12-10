import { describe, expect, it } from 'vitest';
import { CONSENT_MAX_AGE_DAYS, CONSENT_VERSION, isFresh } from '@/lib/consent';

const day = 86_400_000;
const now = Date.UTC(2026, 11, 10);

describe('stored consent', () => {
  it('is valid for about six months', () => {
    expect(isFresh({ version: CONSENT_VERSION, choices: { ga4: false }, date: new Date(now - 10 * day).toISOString() }, now)).toBe(true);
    expect(isFresh({ version: CONSENT_VERSION, choices: {}, date: new Date(now - (CONSENT_MAX_AGE_DAYS + 1) * day).toISOString() }, now)).toBe(false);
  });

  it('is asked again after a version change, for a broken record or a date in the future', () => {
    expect(isFresh({ version: CONSENT_VERSION + 1, choices: {}, date: new Date(now).toISOString() }, now)).toBe(false);
    expect(isFresh(null, now)).toBe(false);
    expect(isFresh({ version: CONSENT_VERSION, choices: {}, date: 'not a date' }, now)).toBe(false);
    expect(isFresh({ version: CONSENT_VERSION, choices: {}, date: new Date(now + day).toISOString() }, now)).toBe(false);
  });
});
