// Build-time content loader. Every page is prerendered, so these functions only run during
// `next build` (or in dev). They read `content/` with fs and validate with zod; a file that fails
// validation stops the build with its path and the failing field.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { z } from 'zod';
import {
  blogSchema,
  certificationsSchema,
  chemistrySchema,
  companySchema,
  contactsSchema,
  formatIssues,
  marketSchema,
  navigationSchema,
  pageSchema,
  splitFrontMatter,
  tilesSchema,
  trackingSchema,
  FAMILY_SLUGS,
  type BlogPost,
  type Chemistry,
  type Market,
  type Page,
  type TileData,
} from './content-schemas';

const contentDir = path.join(process.cwd(), 'content');
const cache = new Map<string, unknown>();

function memo<T>(key: string, load: () => T): T {
  if (!cache.has(key)) cache.set(key, load());
  return cache.get(key) as T;
}

function fail(file: string, issues: string[]): never {
  throw new Error(`Invalid content file content/${file}\n  - ${issues.join('\n  - ')}`);
}

function readFrontMatterFile<S extends z.ZodType>(rel: string, schema: S): { data: z.infer<S>; body: string } {
  const raw = fs.readFileSync(path.join(contentDir, rel), 'utf8');
  let parts;
  try {
    parts = splitFrontMatter(raw);
  } catch (e) {
    fail(rel, [(e as Error).message]);
  }
  const parsed = schema.safeParse(parseYaml(parts.yaml));
  if (!parsed.success) fail(rel, formatIssues(parsed.error));
  return { data: parsed.data, body: parts.body.trim() };
}

function readJson<S extends z.ZodType>(rel: string, schema: S): z.infer<S> {
  const parsed = schema.safeParse(JSON.parse(fs.readFileSync(path.join(contentDir, rel), 'utf8')));
  if (!parsed.success) fail(rel, formatIssues(parsed.error));
  return parsed.data;
}

function listSlugs(collection: string): string[] {
  const dir = path.join(contentDir, collection);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx$/, ''))
    .sort();
}

// ---- pages -------------------------------------------------------------------------------------
export type LoadedPage = Page & { body: string };

export function getPage(slug: string): LoadedPage {
  return memo(`page:${slug}`, () => {
    const { data, body } = readFrontMatterFile(`pages/${slug}.mdx`, pageSchema);
    if (data.slug !== slug) fail(`pages/${slug}.mdx`, [`slug: must equal the file name ("${slug}")`]);
    return { ...data, body };
  });
}

// ---- markets -----------------------------------------------------------------------------------
export function getMarkets(): Market[] {
  return memo('markets', () =>
    listSlugs('markets')
      .map((slug) => {
        const { data } = readFrontMatterFile(`markets/${slug}.mdx`, marketSchema);
        if (data.slug !== slug) fail(`markets/${slug}.mdx`, [`slug: must equal the file name ("${slug}")`]);
        return data;
      })
      .sort((a, b) => a.number - b.number),
  );
}

export function getMarket(slug: string): Market | undefined {
  return getMarkets().find((m) => m.slug === slug);
}

// ---- chemistries -------------------------------------------------------------------------------
export function getChemistries(): Chemistry[] {
  return memo('chemistries', () =>
    listSlugs('chemistries')
      .map((slug) => {
        const { data } = readFrontMatterFile(`chemistries/${slug}.mdx`, chemistrySchema);
        if (data.slug !== slug) fail(`chemistries/${slug}.mdx`, [`slug: must equal the file name ("${slug}")`]);
        return data;
      })
      .sort((a, b) => a.number - b.number),
  );
}

export function getChemistry(slug: string): Chemistry | undefined {
  return getChemistries().find((c) => c.slug === slug);
}

export function getFamilies(): { slug: (typeof FAMILY_SLUGS)[number]; chemistries: Chemistry[] }[] {
  const all = getChemistries();
  return FAMILY_SLUGS.map((slug) => ({ slug, chemistries: all.filter((c) => c.family === slug) }));
}

// ---- blog --------------------------------------------------------------------------------------
export type LoadedPost = BlogPost & { body: string; readingMinutes: number };

export function getPosts(): LoadedPost[] {
  return memo('posts', () =>
    listSlugs('blog')
      .map((slug) => {
        const { data, body } = readFrontMatterFile(`blog/${slug}.mdx`, blogSchema);
        if (data.slug !== slug) fail(`blog/${slug}.mdx`, [`slug: must equal the file name ("${slug}")`]);
        const words = body.split(/\s+/).filter(Boolean).length;
        return { ...data, body, readingMinutes: Math.max(1, Math.round(words / 220)) };
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug))),
  );
}

export function getPost(slug: string): LoadedPost | undefined {
  return getPosts().find((p) => p.slug === slug);
}

// ---- site data ---------------------------------------------------------------------------------
export const getCompany = () => memo('company', () => readJson('site/company.json', companySchema));
export const getContacts = () => memo('contacts', () => readJson('site/contacts.json', contactsSchema));
export const getCertifications = () =>
  memo('certifications', () => readJson('site/certifications.json', certificationsSchema));
export const getNavigation = () => memo('navigation', () => readJson('site/navigation.json', navigationSchema));
export const getTracking = () => memo('tracking', () => readJson('site/tracking.json', trackingSchema));
export const getTiles = (): TileData[] => memo('tiles', () => readJson('boards/tiles.json', tilesSchema).tiles);

export function getTilesByKind(kind: TileData['kind']): TileData[] {
  return getTiles().filter((t) => t.kind === kind);
}

export function getTile(id: string): TileData {
  const tile = getTiles().find((t) => t.id === id);
  if (!tile) throw new Error(`Unknown tile id "${id}" (content/boards/tiles.json)`);
  return tile;
}

/** PLACEHOLDER notes are visible in dev/preview and hidden in production unless SHOW_PLACEHOLDERS=true. */
export function showPlaceholders(): boolean {
  const flag = process.env.SHOW_PLACEHOLDERS;
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}
