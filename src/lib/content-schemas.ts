// Zod schemas for every content file (plan/08 §1). Imported by the Next app (src/lib/content.ts)
// and, through Node's built-in TypeScript support, by scripts/validate-content.mjs.
// Keep this file free of path aliases and non-erasable TypeScript syntax.
import { z } from 'zod';

export const HUES = ['green', 'plum', 'coral', 'indigo', 'amber', 'teal', 'slate', 'cyan'] as const;
export const hueSchema = z.enum(HUES);
export type Hue = z.infer<typeof hueSchema>;

export const MARKET_SLUGS = [
  'agrochemicals',
  'personal-and-home-care',
  'paints-and-pigments',
  'textile',
  'food-additives',
  'lube-additives',
  'oil-and-gas',
  'industrial-care',
] as const;

export const FAMILY_SLUGS = [
  'alkoxylates',
  'phenolic-ethoxylates',
  'oil-and-polyol-ethoxylates',
  'esters',
  'polyglycols-and-copolymers',
  'anionics-and-phosphates',
  'preservatives',
  'resins',
] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be lowercase kebab-case');
const nonEmpty = z.string().min(1);
const placeholderId = z.string().regex(/^PH-\d{2}$/, 'must look like PH-01');

export const seoSchema = z.strictObject({
  title: nonEmpty,
  description: z.string().max(160, 'meta description must be at most 160 characters').optional(),
  absoluteTitle: z.boolean().optional(),
});

const sourceSchema = z.union([z.array(nonEmpty), nonEmpty]);

// ---- markets -----------------------------------------------------------------------------------
export const applicationSchema = z.strictObject({
  id: slug,
  aliasIds: z.array(slug).default([]),
  title: nonEmpty,
  intro: nonEmpty,
  products: z.array(nonEmpty),
});

export const formulationTableSchema = z.strictObject({
  id: slug,
  title: nonEmpty,
  columns: z.array(nonEmpty).min(2),
  rows: z.array(z.array(z.string())).min(1),
  note: z.string().optional(),
});

export const marketSchema = z.strictObject({
  slug: z.enum(MARKET_SLUGS),
  title: nonEmpty,
  symbol: z.string().min(1).max(3),
  number: z.number().int().min(1).max(99),
  hue: hueSchema,
  oneLiner: nonEmpty,
  intro: nonEmpty,
  image: z.string().nullable().default(null),
  brochure: z.strictObject({ file: nonEmpty, sizeKb: z.number() }).nullable().default(null),
  applications: z.array(applicationSchema),
  /** Product names the old market page listed without assigning them to an application. */
  otherProducts: z.array(nonEmpty).default([]),
  formulationTables: z.array(formulationTableSchema).default([]),
  formulationIntro: z.string().optional(),
  seo: seoSchema,
  source: sourceSchema,
  placeholders: z.array(placeholderId).default([]),
});

// ---- chemistries -------------------------------------------------------------------------------
export const chemistrySchema = z.strictObject({
  slug,
  title: nonEmpty,
  family: z.enum(FAMILY_SLUGS),
  symbol: z.string().min(1).max(3),
  number: z.number().int().min(1).max(99),
  subtitle: nonEmpty,
  intro: nonEmpty,
  benefitsTitle: z.string().optional(),
  benefits: z.array(z.strictObject({ title: nonEmpty, text: nonEmpty })).default([]),
  variantsTitle: z.string().optional(),
  variants: z.array(z.strictObject({ name: nonEmpty, description: z.string().default('') })).default([]),
  markets: z.array(z.enum(MARKET_SLUGS)).default([]),
  whyChooseTitle: z.string().optional(),
  whyChoose: z.array(nonEmpty).default([]),
  faqs: z.array(z.strictObject({ q: nonEmpty, a: nonEmpty })).default([]),
  cta: z.string().default(''),
  mergedFrom: z.array(nonEmpty).default([]),
  seo: seoSchema,
  source: sourceSchema,
  placeholders: z.array(placeholderId).default([]),
});

// ---- pages -------------------------------------------------------------------------------------
const actionSchema = z.strictObject({
  label: nonEmpty,
  href: nonEmpty,
  variant: z.enum(['primary', 'secondary', 'text']).optional(),
  external: z.boolean().optional(),
});

const sectionItemSchema = z.strictObject({
  title: z.string().optional(),
  text: z.string().optional(),
  image: z.string().optional(),
  href: z.string().optional(),
  linkLabel: z.string().optional(),
  year: z.string().optional(),
  value: z.string().optional(),
  label: z.string().optional(),
  caption: z.string().optional(),
  placeholder: placeholderId.optional(),
});

const tableSchema = z.strictObject({
  caption: nonEmpty,
  columns: z.array(nonEmpty).min(2),
  rows: z.array(z.array(z.string())).min(1),
  note: z.string().optional(),
});

/** One flexible, typed block. Templates (plan/05) read the keys they need from `sections.<name>`. */
export const sectionSchema = z.strictObject({
  eyebrow: z.string().optional(),
  title: z.string().optional(),
  text: z.string().optional(),
  paragraphs: z.array(nonEmpty).optional(),
  list: z.array(nonEmpty).optional(),
  items: z.array(sectionItemSchema).optional(),
  table: tableSchema.optional(),
  tables: z.array(tableSchema).optional(),
  image: z.string().optional(),
  imageAlt: z.string().optional(),
  action: actionSchema.optional(),
  actions: z.array(actionSchema).optional(),
  note: z.string().optional(),
  /** PLACEHOLDER id (plan/08 §7) attached to this block; the note text is `ownerAction`. */
  placeholder: placeholderId.optional(),
  ownerAction: z.string().optional(),
  /** When true the whole block is omitted in production until the owner supplies the content. */
  hideUntilSupplied: z.boolean().optional(),
});

export const pageSchema = z.strictObject({
  slug,
  title: nonEmpty,
  eyebrow: z.string().optional(),
  subtitle: z.string().optional(),
  lead: z.string().optional(),
  sections: z.record(z.string(), sectionSchema).default({}),
  seo: seoSchema,
  source: sourceSchema,
  placeholders: z.array(placeholderId).default([]),
  noindex: z.boolean().default(false),
  updated: z.string().optional(),
});

// ---- blog --------------------------------------------------------------------------------------
export const blogSchema = z.strictObject({
  title: nonEmpty,
  slug,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'must be an ISO date (YYYY-MM-DD)'),
  updated: z.string().optional(),
  categories: z.array(nonEmpty).default([]),
  related: z.array(nonEmpty).default([]),
  image: z.string().nullable().optional(),
  excerpt: nonEmpty,
  seo: seoSchema,
  source: sourceSchema,
  placeholders: z.array(placeholderId).default([]),
});

// ---- site data ---------------------------------------------------------------------------------
export const factSchema = z.strictObject({
  id: slug,
  value: nonEmpty,
  label: nonEmpty,
  source: nonEmpty,
  confirmed: z.boolean(),
  note: z.string().optional(),
});

export const companySchema = z.strictObject({
  tradingName: nonEmpty,
  legalName: z.strictObject({ value: z.string().nullable(), confirmed: z.boolean(), note: z.string().optional() }),
  founded: z.strictObject({ year: z.number().int(), confirmed: z.boolean(), source: nonEmpty }),
  founder: z.string().optional(),
  promoter: z.string().optional(),
  mission: z.string().optional(),
  values: z.array(z.strictObject({ title: nonEmpty, text: nonEmpty })).default([]),
  facts: z.array(factSchema),
  sameAs: z.array(z.string().url()).default([]),
  source: sourceSchema,
});

export const contactsSchema = z.strictObject({
  locations: z.array(
    z.strictObject({
      id: slug,
      label: nonEmpty,
      addressLines: z.array(nonEmpty).min(1),
      mapsQuery: nonEmpty,
      locality: z.string().optional(),
      region: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string().optional(),
    }),
  ),
  phones: z.array(
    z.strictObject({
      id: slug,
      department: nonEmpty,
      e164: z.string().regex(/^\+\d{8,15}$/, 'must be E.164'),
      display: nonEmpty,
      group: z.enum(['department', 'hr', 'general']).default('department'),
    }),
  ),
  emails: z.array(z.strictObject({ id: slug, label: nonEmpty, address: z.string().email() })),
  source: sourceSchema,
});

export const certificationsSchema = z.strictObject({
  certificates: z.array(
    z.strictObject({
      id: slug,
      name: nonEmpty,
      standard: z.string().optional(),
      badges: z.array(nonEmpty).min(1),
      issuer: z.string().nullable().default(null),
      validFrom: z.string().nullable().default(null),
      validTo: z.string().nullable().default(null),
      validity: z.string().nullable().default(null),
      file: z.string().nullable().default(null),
      sizeKb: z.number().nullable().default(null),
      publish: z.boolean(),
      showBadge: z.boolean().default(false),
      source: nonEmpty,
      note: z.string().optional(),
    }),
  ),
  memberships: z
    .array(z.strictObject({ id: slug, name: nonEmpty, publish: z.boolean(), source: nonEmpty, note: z.string().optional() }))
    .default([]),
  source: sourceSchema,
});

const navLinkSchema = z.strictObject({ label: nonEmpty, href: nonEmpty });
export const navigationSchema = z.strictObject({
  header: z.strictObject({
    company: z.array(navLinkSchema),
    direct: z.array(navLinkSchema),
    cta: navLinkSchema,
    compactCta: navLinkSchema,
  }),
  footer: z.strictObject({
    chemistryFamilies: z.array(slug),
    company: z.array(navLinkSchema),
    legal: z.array(navLinkSchema),
  }),
  hubs: z.record(z.string(), navLinkSchema),
});

export const trackingSchema = z.strictObject({
  tools: z.array(
    z.strictObject({
      id: slug,
      name: nonEmpty,
      provider: nonEmpty,
      purpose: nonEmpty,
      enabled: z.boolean(),
      requiresConsent: z.boolean(),
      envVar: z.string().nullable().default(null),
      cookies: z.array(z.strictObject({ name: nonEmpty, purpose: nonEmpty, duration: nonEmpty })).default([]),
      note: z.string().optional(),
    }),
  ),
});

export const TILE_KINDS = ['market', 'chemistry', 'family', 'service'] as const;
export const tileSchema = z.strictObject({
  id: nonEmpty,
  kind: z.enum(TILE_KINDS),
  href: z.string().regex(/^\/[a-z0-9\-/#]*$/, 'must be an internal path'),
  symbol: z.string().min(1).max(3),
  number: z.number().int().min(1).max(99).nullable().default(null),
  title: nonEmpty,
  description: z.string().default(''),
  hue: hueSchema,
  featured: z.boolean().default(false),
  icon: z.string().optional(),
  family: z.string().optional(),
});
export const tilesSchema = z.strictObject({ tiles: z.array(tileSchema) });

export type Market = z.infer<typeof marketSchema>;
export type Application = z.infer<typeof applicationSchema>;
export type Chemistry = z.infer<typeof chemistrySchema>;
export type Page = z.infer<typeof pageSchema>;
export type PageSection = z.infer<typeof sectionSchema>;
export type SectionItem = z.infer<typeof sectionItemSchema>;
export type SectionAction = z.infer<typeof actionSchema>;
export type BlogPost = z.infer<typeof blogSchema>;
export type Company = z.infer<typeof companySchema>;
export type Fact = z.infer<typeof factSchema>;
export type Contacts = z.infer<typeof contactsSchema>;
export type Certifications = z.infer<typeof certificationsSchema>;
export type Navigation = z.infer<typeof navigationSchema>;
export type Tracking = z.infer<typeof trackingSchema>;
export type TileData = z.infer<typeof tileSchema>;

export const FAMILY_NAMES: Record<(typeof FAMILY_SLUGS)[number], string> = {
  alkoxylates: 'Alcohol, acid & amine alkoxylates',
  'phenolic-ethoxylates': 'Phenolic ethoxylates',
  'oil-and-polyol-ethoxylates': 'Natural-oil & polyol ethoxylates',
  esters: 'Esters & polysorbates',
  'polyglycols-and-copolymers': 'Polyglycols & EO/PO copolymers',
  'anionics-and-phosphates': 'Anionics & phosphate esters',
  preservatives: 'Preservatives',
  resins: 'Resins',
};

export const FAMILY_HUES: Record<(typeof FAMILY_SLUGS)[number], Hue> = {
  alkoxylates: 'indigo',
  'phenolic-ethoxylates': 'slate',
  'oil-and-polyol-ethoxylates': 'green',
  esters: 'plum',
  'polyglycols-and-copolymers': 'cyan',
  'anionics-and-phosphates': 'coral',
  preservatives: 'teal',
  resins: 'amber',
};

/** Collection name -> schema for front-matter files; file name -> schema for JSON data. */
export const collectionSchemas = {
  pages: pageSchema,
  markets: marketSchema,
  chemistries: chemistrySchema,
  blog: blogSchema,
} as const;

export const dataSchemas = {
  'site/company.json': companySchema,
  'site/contacts.json': contactsSchema,
  'site/certifications.json': certificationsSchema,
  'site/navigation.json': navigationSchema,
  'site/tracking.json': trackingSchema,
  'boards/tiles.json': tilesSchema,
} as const;

/** Splits "---\nyaml\n---\nbody" into its parts. Throws when the front matter fence is missing. */
export function splitFrontMatter(raw: string): { yaml: string; body: string } {
  const text = raw.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  if (!text.startsWith('---\n')) throw new Error('file must start with a "---" front matter fence');
  const end = text.indexOf('\n---', 4);
  if (end === -1) throw new Error('front matter is not closed with "---"');
  const after = text.indexOf('\n', end + 1);
  return { yaml: text.slice(4, end + 1), body: after === -1 ? '' : text.slice(after + 1) };
}

/** "seo.title: Required" style messages, one per issue. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`);
}
