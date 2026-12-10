import { describe, expect, it } from 'vitest';
import { COUNTRIES, defaultsFromInterest, INTERESTS, marketOf, validateEnquiry } from '@/lib/enquiry-schema';
import { validEnquiry as valid } from '../fixtures/enquiry';

describe('enquiry schema', () => {
  it('accepts a complete enquiry and applies defaults', () => {
    const r = validateEnquiry(valid);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.consent).toBe(true);
      expect(r.data.referrerPath).toBe('');
    }
    expect(validateEnquiry({ ...valid, interest: '', product: '', phone: '' }).ok).toBe(true);
  });

  it('accepts the string values a classic form post sends', () => {
    expect(validateEnquiry({ ...valid, consent: 'on', startedAt: '1700000000000' }).ok).toBe(true);
  });

  it('reports one message per missing required field', () => {
    const r = validateEnquiry({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['company', 'consent', 'country', 'email', 'enquiryType', 'message', 'name']);
  });

  it.each([
    ['message', 'too short', 'message'],
    ['email', 'not-an-email', 'email'],
    ['phone', 'call me', 'phone'],
    ['country', 'Germany', 'country'],
    ['country', 'XX', 'country'],
    ['interest', 'chemistry:unknown', 'interest'],
    ['enquiryType', 'spam', 'enquiryType'],
    ['consent', false, 'consent'],
    ['product', 'x'.repeat(201), 'product'],
    ['name', 'A', 'name'],
  ])('rejects %s = %s', (field, value, errorField) => {
    const r = validateEnquiry({ ...valid, [field]: value });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[errorField as keyof typeof r.errors]).toBeTruthy();
  });

  it('knows 249 countries and the 36 market/chemistry interests', () => {
    expect(COUNTRIES).toHaveLength(249);
    expect(COUNTRIES.find((c) => c.code === 'IN')?.name).toBe('India');
    expect(INTERESTS.filter((i) => i.group === 'Markets')).toHaveLength(8);
    expect(INTERESTS.filter((i) => i.group === 'Chemistries')).toHaveLength(28);
  });

  it('derives domestic/export from the country', () => {
    expect(marketOf('IN')).toBe('domestic');
    expect(marketOf('DE')).toBe('export');
  });

  it('maps ?interest= values from CTA links to form defaults', () => {
    expect(defaultsFromInterest('chemistry:peg')).toEqual({ interest: 'chemistry:peg', enquiryType: 'product' });
    expect(defaultsFromInterest('market:agrochemicals:emulsifiers')).toEqual({ interest: 'market:agrochemicals', enquiryType: 'product' });
    expect(defaultsFromInterest('custom-synthesis')).toEqual({ interest: '', enquiryType: 'custom-synthesis' });
    expect(defaultsFromInterest('documents')).toEqual({ interest: '', enquiryType: 'documents' });
    expect(defaultsFromInterest('<script>')).toEqual({ interest: '', enquiryType: '' });
    expect(defaultsFromInterest(null)).toEqual({ interest: '', enquiryType: '' });
  });
});
