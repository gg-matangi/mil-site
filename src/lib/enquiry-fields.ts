// Field data of the enquiry form that needs no validation library: option lists, field order and
// small helpers. Imported by the form (initial bundle) and by the zod schema (enquiry-schema.ts),
// which the browser loads only when the visitor starts using the form.
import countries from '@/data/countries.json';
import interests from '@/data/interests.json';

export const ENQUIRY_TYPES = [
  { value: 'product', label: 'Product enquiry' },
  { value: 'documents', label: 'Sample or documents (TDS/SDS/CoA)' },
  { value: 'custom-synthesis', label: 'Custom synthesis project' },
  { value: 'other', label: 'Other' },
] as const;
export type EnquiryType = (typeof ENQUIRY_TYPES)[number]['value'];

export const COUNTRIES: { code: string; name: string }[] = countries;
export const INTERESTS: { value: string; label: string; group: string }[] = interests;
export const COUNTRY_CODES = new Set(COUNTRIES.map((c) => c.code));
export const INTEREST_VALUES = new Set(INTERESTS.map((i) => i.value));

/** Seconds a human needs at least to fill the form; faster submissions are treated as spam. */
export const MIN_FILL_SECONDS = 3;
export const MAX_BODY_BYTES = 20 * 1024;

export type EnquiryField =
  | 'enquiryType'
  | 'interest'
  | 'product'
  | 'message'
  | 'name'
  | 'company'
  | 'email'
  | 'phone'
  | 'country'
  | 'consent'
  | 'website'
  | 'startedAt'
  | 'referrerPath';

/** Order of the visible fields (error summary and focus order). */
export const FIELD_ORDER: EnquiryField[] = ['enquiryType', 'interest', 'product', 'message', 'name', 'company', 'email', 'phone', 'country', 'consent'];

/** IN -> domestic, everything else -> export (derived, never asked). */
export function marketOf(country: string): 'domestic' | 'export' {
  return country === 'IN' ? 'domestic' : 'export';
}

export function countryName(code: string): string {
  return COUNTRIES.find((c) => c.code === code)?.name ?? code;
}

export function interestLabel(value: string): string {
  return INTERESTS.find((i) => i.value === value)?.label ?? '';
}

/**
 * Maps the `?interest=` query value of CTA links to form defaults:
 * "chemistry:peg", "market:agrochemicals", "market:agrochemicals:emulsifiers",
 * "custom-synthesis", "documents". Unknown values give no default.
 */
export function defaultsFromInterest(param: string | null | undefined): { interest: string; enquiryType: EnquiryType | '' } {
  if (!param) return { interest: '', enquiryType: '' };
  if (param === 'custom-synthesis') return { interest: '', enquiryType: 'custom-synthesis' };
  if (param === 'documents') return { interest: '', enquiryType: 'documents' };
  const [kind, slug] = param.split(':');
  const value = `${kind}:${slug}`;
  if (INTEREST_VALUES.has(value)) return { interest: value, enquiryType: 'product' };
  return { interest: '', enquiryType: '' };
}
