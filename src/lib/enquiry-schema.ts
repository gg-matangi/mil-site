// One schema for the enquiry form, used by the browser (EnquiryForm) and the server
// (src/app/api/enquiry/route.ts). Field list and rules: plan/09 §2.1.
import { z } from 'zod';
import { COUNTRY_CODES, INTEREST_VALUES, type EnquiryField } from './enquiry-fields';

export * from './enquiry-fields';

// zod normally probes `Function("")` to see whether it may compile validators. The site's
// Content-Security-Policy forbids eval, and the probe itself is reported as a violation, so zod is
// told up front to use its interpreter.
z.config({ jitless: true });

const countryCodes = COUNTRY_CODES;
const interestValues = INTEREST_VALUES;

const trimmed = (min: number, max: number, tooShort: string, tooLong: string) =>
  z
    .string({ error: tooShort })
    .trim()
    .min(min, tooShort)
    .max(max, tooLong);

export const enquirySchema = z.object({
  enquiryType: z.enum(['product', 'documents', 'custom-synthesis', 'other'], { error: 'Choose what your enquiry is about.' }),
  interest: z
    .string()
    .trim()
    .refine((v) => v === '' || interestValues.has(v), 'Choose a market or chemistry from the list, or leave it empty.')
    .default(''),
  product: z.string().trim().max(200, 'Use 200 characters or fewer for the product name.').default(''),
  message: trimmed(20, 5000, 'Describe your requirement in at least 20 characters.', 'Use 5,000 characters or fewer for your requirement.'),
  name: trimmed(2, 120, 'Enter your full name.', 'Use 120 characters or fewer for your name.'),
  company: trimmed(2, 160, 'Enter your company name.', 'Use 160 characters or fewer for the company name.'),
  email: z
    .string({ error: 'Enter your business e-mail address.' })
    .trim()
    .min(1, 'Enter your business e-mail address.')
    .max(254, 'The e-mail address is too long.')
    .email('Enter an e-mail address in the format name@company.com.'),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[+0-9 ()-]{6,25}$/.test(v), 'Enter a phone number with country code, for example +91 98765 43210, or leave it empty.')
    .default(''),
  country: z
    .string({ error: 'Choose your country.' })
    .trim()
    .refine((v) => countryCodes.has(v), 'Choose your country.'),
  consent: z.union([z.literal(true), z.literal('on'), z.literal('true')], { error: 'Tick the box to agree before sending.' }).transform(() => true as const),
  /** Honeypot: must stay empty. Checked by the server, not reported to the sender. */
  website: z.string().max(200).default(''),
  /** Epoch milliseconds when the form was rendered. */
  startedAt: z.coerce.number().int().nonnegative().default(0),
  /** Path of the page the visitor came from (no query string, no personal data). */
  referrerPath: z.string().max(300).default(''),
});

export type EnquiryInput = z.input<typeof enquirySchema>;
export type Enquiry = z.output<typeof enquirySchema>;


export type ValidationResult = { ok: true; data: Enquiry } | { ok: false; errors: Partial<Record<EnquiryField, string>> };

/** Validates raw form values. Returns the first message per field. */
export function validateEnquiry(raw: unknown): ValidationResult {
  const parsed = enquirySchema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Partial<Record<EnquiryField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as EnquiryField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}
