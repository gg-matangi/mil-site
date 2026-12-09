// Pure helpers for scripts/import-wordpress-posts.mjs (WordPress WXR export -> content/blog/*.mdx).
// No file system access in this module, so everything here can be unit-tested
// (tests/unit/wordpress-import.test.ts).
import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';
import { Document, visit } from 'yaml';

/**
 * @typedef {object} WxrItem
 * @property {string} id            wp:post_id
 * @property {string} title         decoded title
 * @property {string} slug          wp:post_name
 * @property {string} type          wp:post_type
 * @property {string} status        wp:status
 * @property {string} date          YYYY-MM-DD (from wp:post_date)
 * @property {string} modified      YYYY-MM-DD (from wp:post_modified) or ''
 * @property {string} contentHtml   content:encoded
 * @property {string} excerptHtml   excerpt:encoded
 * @property {string[]} categories  raw names of <category domain="category">
 * @property {string} thumbnailId   _thumbnail_id post meta or ''
 * @property {string} attachmentUrl wp:attachment_url (attachments only) or ''
 * @property {boolean} passwordProtected
 *
 * @typedef {object} ConversionReport
 * @property {Record<string, number>} shortcodes distinct shortcode name -> occurrences stripped
 * @property {number} imagesDropped
 * @property {number} blocksRemoved   table of contents / share / related-post blocks removed
 * @property {number} internalLinks   internal links rewritten to site-relative paths
 * @property {{ text: string, href: string, reason: string }[]} unlinked links turned into plain text
 *
 * @typedef {object} BlogFrontMatter
 * @property {string} title
 * @property {string} slug
 * @property {string} date
 * @property {string} [updated]
 * @property {string[]} categories
 * @property {string[]} related
 * @property {string | null} image
 * @property {string} excerpt
 * @property {{ title: string, absoluteTitle?: boolean, description: string }} seo
 * @property {string | string[]} source
 * @property {string[]} placeholders
 *
 * @typedef {object} ConvertedPost
 * @property {string} slug
 * @property {string} originalSlug  slug as found in the input (differs when it had to be normalised)
 * @property {BlogFrontMatter} frontMatter
 * @property {string} body      Markdown
 * @property {string} file      full file text ("---\nYAML\n---\n\nbody\n")
 * @property {ConversionReport} report
 * @property {string | null} imageFile  featured image file name found in the export (or null)
 * @property {string} imageSource       '_thumbnail_id' | 'first-body-image' | 'none'
 *
 * @typedef {object} ConvertContext
 * @property {Iterable<string>} [markets]       existing market slugs (content/markets)
 * @property {Iterable<string>} [chemistries]   existing chemistry slugs (content/chemistries)
 * @property {Iterable<string>} [imageFiles]    file names in audit/03_assets/images/blog
 * @property {Iterable<string>} [knownBlogSlugs] blog slugs that will exist (links to them are kept)
 * @property {Map<string, string>} [attachments] attachment post id -> attachment URL
 */

export const SITE_ORIGIN = 'https://www.matangiindustries.com';
const INTERNAL_HOSTS = new Set(['matangiindustries.com', 'www.matangiindustries.com']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_EXCERPT = 160;
export const MAX_SEO_TITLE = 39;

export const EXPORT_HINT =
  'WordPress export not found: put the file at content-import/wordpress-export.xml ' +
  '(WordPress admin → Tools → Export → Posts), then run "npm run import:blog". Nothing was imported.';

// ---- small text helpers ------------------------------------------------------------------------
const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', sbquo: '‚', bdquo: '„', hellip: '…', bull: '•',
  middot: '·', copy: '©', reg: '®', trade: '™', deg: '°', micro: 'µ', times: '×', divide: '÷',
  plusmn: '±', frac12: '½', frac14: '¼', frac34: '¾', sup2: '²', sup3: '³', le: '≤', ge: '≥',
  ne: '≠', asymp: '≈', rarr: '→', larr: '←', laquo: '«', raquo: '»', euro: '€', pound: '£',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', mu: 'μ', omega: 'ω', Omega: 'Ω', shy: '',
};

/** Decodes HTML character references (numeric and the common named ones). */
export function decodeEntities(value) {
  return String(value ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, ref) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return Object.hasOwn(NAMED_ENTITIES, ref) ? NAMED_ENTITIES[ref] : match;
  });
}

/** HTML fragment -> one line of plain text. */
export function htmlToPlainText(html) {
  return decodeEntities(
    String(html ?? '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}

/** "My File_Name (1).PNG" -> "my-file-name-1" (same rule as the asset map: lower case, non-alphanumerics -> "-"). */
export function kebabCase(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Cuts text at a word boundary so the result (including the ellipsis) is at most `max` characters. */
export function makeExcerpt(text, max = MAX_EXCERPT) {
  const clean = String(text ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
  if (clean.length <= max) return clean;
  let cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  if (space > max / 2) cut = cut.slice(0, space);
  return cut.replace(/[\s,;:.!?\-–—(]+$/, '') + '…';
}

/** Removes e-mail addresses from a log line (the export contains author e-mails). */
export function redactEmails(line) {
  return String(line).replace(/[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/gi, '[e-mail removed]');
}

/** Inline Markdown -> plain text (used for excerpts and word counts). */
export function markdownToPlainText(markdown) {
  return String(markdown ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[((?:\\.|[^\]\\])*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[\s(])[*_](?=\S)/g, '$1')
    .replace(/(\S)[*_](?=[\s).,;:!?]|$)/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!|>~=])/g, '$1')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}

/** Text of the first ordinary paragraph of a Markdown body (skips headings, lists, tables, code, quotes). */
export function firstParagraphText(markdown) {
  let inFence = false;
  for (const block of String(markdown ?? '').split(/\n{2,}/)) {
    const first = block.trimStart();
    if (/^(```|~~~)/.test(first)) {
      const fences = block.match(/^\s*(```|~~~)/gm)?.length ?? 0;
      if (fences % 2 === 1) inFence = !inFence;
      continue;
    }
    if (inFence || !first) continue;
    if (/^(#{1,6}\s|\||>|[-*+]\s|\d+\.\s|\* \* \*$)/.test(first)) continue;
    const text = markdownToPlainText(block);
    if (text) return text;
  }
  return '';
}

/** Number of words in a Markdown body (tokens that contain a letter or digit). */
export function countWords(markdown) {
  const text = String(markdown ?? '')
    .split('\n')
    .filter((line) => !/^\s*\|?\s*(:?-{3,}:?\s*\|?\s*)+$/.test(line))
    .map((line) => line.replace(/^\s*(#{1,6}|[-*+]|\d+\.|>)\s+/, '').replace(/\|/g, ' '))
    .join(' ');
  return markdownToPlainText(text)
    .split(' ')
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

// ---- WXR parsing -------------------------------------------------------------------------------
const ARRAY_TAGS = new Set(['item', 'category', 'wp:postmeta']);

function text(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return text(value[0]);
  if (typeof value === 'object') return String(value['#text'] ?? '');
  return String(value);
}

function datePart(value) {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(text(value).trim());
  return m && m[1] !== '0000-00-00' ? m[1] : '';
}

/**
 * Parses a WordPress export (WXR). Author records, e-mail addresses and comments are never read.
 * @param {string} xml
 * @returns {WxrItem[]}
 */
export function parseWxr(xml) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    // A WXR file has no DTD entities; the limits only matter for the five XML entities, and a
    // large export can contain more than the default 100 000 expanded characters of those.
    processEntities: { enabled: true, maxExpandedLength: Number.MAX_SAFE_INTEGER, maxTotalExpansions: Number.MAX_SAFE_INTEGER },
    isArray: (name) => ARRAY_TAGS.has(name),
  });
  const doc = parser.parse(String(xml).replace(/^\uFEFF/, ''));
  const channel = Array.isArray(doc?.rss?.channel) ? doc.rss.channel[0] : doc?.rss?.channel;
  if (!channel || typeof channel !== 'object') {
    throw new Error('not a WordPress export (WXR): <rss><channel> not found');
  }
  const items = Array.isArray(channel.item) ? channel.item : [];
  return items.map((item) => {
    const meta = Array.isArray(item['wp:postmeta']) ? item['wp:postmeta'] : [];
    const thumb = meta.find((m) => text(m?.['wp:meta_key']) === '_thumbnail_id');
    const categories = (Array.isArray(item.category) ? item.category : [])
      .filter((c) => c && typeof c === 'object' && c['@_domain'] === 'category')
      .map((c) => text(c));
    const date = datePart(item['wp:post_date']) || datePart(item['wp:post_date_gmt']);
    const modified = datePart(item['wp:post_modified']) || datePart(item['wp:post_modified_gmt']);
    return {
      id: text(item['wp:post_id']).trim(),
      title: decodeEntities(text(item.title)).replace(/\s+/g, ' ').trim(),
      slug: text(item['wp:post_name']).trim(),
      type: text(item['wp:post_type']).trim(),
      status: text(item['wp:status']).trim(),
      date,
      modified,
      contentHtml: text(item['content:encoded']),
      excerptHtml: text(item['excerpt:encoded']),
      categories,
      thumbnailId: thumb ? text(thumb['wp:meta_value']).trim() : '',
      attachmentUrl: text(item['wp:attachment_url']).trim(),
      passwordProtected: text(item['wp:post_password']).trim() !== '',
    };
  });
}

/**
 * Keeps published posts only; everything else is counted by type or status.
 * @param {WxrItem[]} items
 */
export function selectPublishedPosts(items) {
  /** @type {WxrItem[]} */
  const posts = [];
  /** @type {Record<string, number>} */
  const skippedByType = {};
  /** @type {Record<string, number>} */
  const skippedByStatus = {};
  for (const item of items) {
    if (item.type !== 'post') {
      const key = item.type || '(no type)';
      skippedByType[key] = (skippedByType[key] ?? 0) + 1;
    } else if (item.status !== 'publish' || item.passwordProtected) {
      const key = item.status !== 'publish' ? item.status || '(no status)' : 'password-protected';
      skippedByStatus[key] = (skippedByStatus[key] ?? 0) + 1;
    } else {
      posts.push(item);
    }
  }
  return { posts, skippedByType, skippedByStatus };
}

/** attachment post id -> attachment URL. @param {WxrItem[]} items */
export function attachmentUrlsById(items) {
  /** @type {Map<string, string>} */
  const map = new Map();
  for (const item of items) {
    if (item.type === 'attachment' && item.id && item.attachmentUrl) map.set(item.id, item.attachmentUrl);
  }
  return map;
}

// ---- categories and related --------------------------------------------------------------------
const CATEGORY_MERGES = new Map([
  ['eo/po block copolymers', 'EO/PO Block Copolymers'],
  ['eo/po block copolymer', 'EO/PO Block Copolymers'],
  ['eo po block copolymers', 'EO/PO Block Copolymers'],
  ['eo po block copolymer', 'EO/PO Block Copolymers'],
  ['phenoxy blends', 'Phenoxyethanol Blends'],
  ['phenoxyethanol blends', 'Phenoxyethanol Blends'],
]);
const CATEGORY_DROP = new Set(['anonymous', 'uncategorized', 'uncategorised']);

/**
 * Trims, merges the known duplicates, drops "anonymous"/"Uncategorized", de-duplicates case-insensitively.
 * @param {Iterable<string>} names
 * @returns {string[]}
 */
export function cleanCategories(names) {
  const seen = new Set();
  const out = [];
  for (const raw of names ?? []) {
    const name = decodeEntities(raw).replace(/[\s\u00a0]+/g, ' ').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (CATEGORY_DROP.has(key)) continue;
    const merged = CATEGORY_MERGES.get(key) ?? name;
    const mergedKey = merged.toLowerCase();
    if (seen.has(mergedKey)) continue;
    seen.add(mergedKey);
    out.push(merged);
  }
  return out;
}

// Explicit keyword -> slug map (slugs are file names in content/markets and content/chemistries).
// Order matters: more specific chemistries come before the generic ones.
const RELATED_KEYWORDS = [
  // markets
  [/agro\s?-?chemical|pesticid|herbicid|insecticid|fungicid|\bcrop|adjuvant|\b(?:EC|SC|SL|WP|WDG|OD) formulations?\b/i, 'agrochemicals'],
  [/personal\s*(?:&|and)?\s*home\s*care|personal care|home care|cosmetic|skin\s?care|hair\s?care|shampoo/i, 'personal-and-home-care'],
  [/\bpaints?\b|pigment|coatings?\b/i, 'paints-and-pigments'],
  [/textile|scouring|dyeing/i, 'textile'],
  [/\bfood\b/i, 'food-additives'],
  [/lubricant|\blube\b|metal\s?working/i, 'lube-additives'],
  [/oil\s*(?:&|and)\s*gas|oil\s?field|drilling|\bshale\b|\bmud\b|demulsifier|corrosion inhibitor/i, 'oil-and-gas'],
  [/industrial (?:care|cleaning)|institutional cleaning|\bCIP\b|\bI\s?&\s?I\b/i, 'industrial-care'],
  // chemistries
  [/polysorbate|sorbitan ester ethoxylate|ethoxylated sorbitan/i, 'ethoxylated-sorbitan-ester'],
  [/(?<!ethoxylated )sorbitan(?![\w\s-]{0,24}ethoxylat)/i, 'sorbitan-ester'],
  [/EO\s*\/?\s*PO\b|block co-?polymer/i, 'eopo-block-copolymer'],
  [/phenoxy(?:ethanol)? blends?/i, 'phenoxyethanol-blends'],
  [/phenoxy\s?ethanol(?! blend)/i, 'phenoxyethanol'],
  [/phosphate esters?/i, 'phosphate-ester'],
  [/hydrogenated castor/i, 'peg-hydrogenated-castor-oil'],
  [/castor oil ethoxylate|ethoxylated castor/i, 'castor-oil-ethoxylate'],
  [/\bPEG[\s-]?\d*\s?(?:mono|di)?\s?(?:oleate|stearate|laurate)|\bPEG esters?|polyethylene glycol esters?/i, 'peg-esters'],
  [/\bPEG\b(?![\s-]?(?:esters?|mono|di\b|\d*\s?(?:oleate|stearate|laurate|hydrogenated)))|polyethylene glycol(?! ester)/i, 'peg'],
  [/amine ethoxylate|ethoxylated amine/i, 'ethoxylated-amine'],
  [/glycerine? ethoxylate/i, 'glycerine-ethoxylate'],
  [/sorbitol ethoxylate/i, 'sorbitol-ethoxylate'],
  [/branched (?:fatty )?alcohol ethoxylate|tri\s?-?decyl alcohol|isotridecyl/i, 'branched-fatty-alcohol-ethoxylate'],
  [/linear alcohol ethoxylate|fatty alcohol ethoxylate|lauryl alcohol ethoxylate/i, 'fatty-alcohol-ethoxylate'],
  [/alkyl\s?phenol ethoxylate|nonyl\s?phenol/i, 'alkyl-phenol-ethoxylated'],
  [/fatty acid ethoxylate/i, 'acid-ethoxylate'],
  [/\banionic/i, 'anionic-surfactants'],
  [/glyceryl|glycerol mono/i, 'glyceryl-ester'],
];

/**
 * Suggests up to 4 market/chemistry slugs from the categories (first) and the title.
 * Only slugs that exist in `available` are returned.
 * @param {{ categories?: string[], title?: string }} post
 * @param {{ markets?: Iterable<string>, chemistries?: Iterable<string> }} available
 * @returns {string[]}
 */
export function suggestRelated(post, available) {
  const existing = new Set([...(available?.markets ?? []), ...(available?.chemistries ?? [])]);
  const out = [];
  for (const haystack of [(post.categories ?? []).join(' | '), post.title ?? '']) {
    if (!haystack) continue;
    for (const [pattern, slug] of RELATED_KEYWORDS) {
      if (out.length >= 4) return out;
      if (existing.has(slug) && !out.includes(slug) && pattern.test(haystack)) out.push(slug);
    }
  }
  return out;
}

// ---- featured image ----------------------------------------------------------------------------
/** File name (last path segment, URL-decoded) of a URL or path. */
export function fileNameFromUrl(url) {
  const clean = String(url ?? '').split(/[?#]/)[0] ?? '';
  const last = clean.split('/').pop() ?? '';
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/**
 * Image-manifest id ("blog/<kebab-name>") when a file with the same name exists in the audit blog
 * images (extension and case are ignored; WordPress "-scaled" / "-1024x512" suffixes are tolerated).
 * @param {string | null | undefined} fileName
 * @param {Iterable<string> | undefined} availableFiles
 * @returns {string | null}
 */
export function imageIdForFile(fileName, availableFiles) {
  if (!fileName) return null;
  const base = (name) => String(name).replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase();
  const wanted = base(fileName);
  const candidates = [wanted, wanted.replace(/-scaled$/, ''), wanted.replace(/-\d+x\d+$/, '')];
  for (const file of availableFiles ?? []) {
    if (candidates.includes(base(file))) return `blog/${kebabCase(String(file).replace(/\.[a-z0-9]{2,5}$/i, ''))}`;
  }
  return null;
}

/** File names of all <img> elements in an HTML fragment, in document order. */
export function imageFileNames(html) {
  const names = [];
  for (const tag of String(html ?? '').match(/<img\b[^>]*>/gi) ?? []) {
    const m = /\s(?:src|data-src|data-lazy-src|nitro-lazy-src)\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const url = m ? (m[1] ?? m[2] ?? '') : '';
    if (url && !url.startsWith('data:')) names.push(fileNameFromUrl(decodeEntities(url)));
  }
  return names;
}

// ---- HTML clean-up before conversion -----------------------------------------------------------
const REMOVED_ELEMENTS = 'script|style|iframe|form|noscript|template|svg|object|embed|video|audio|select|textarea|button';

/** Drops comments, <script>/<style>/<iframe>/<form>…, inline event handlers and style attributes. */
export function sanitizeHtml(html) {
  return String(html ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(new RegExp(`<(${REMOVED_ELEMENTS})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, 'gi'), '')
    .replace(new RegExp(`<\\/?(?:${REMOVED_ELEMENTS}|input|link|meta)\\b[^>]*>`, 'gi'), '')
    .replace(/<[a-zA-Z][^<>]*>/g, (tag) =>
      tag.replace(/\s(?:on[a-z]+|style)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, ''),
    );
}

// Shortcodes whose inner content is not prose (an image caption, an URL, base64, a gallery…).
const SHORTCODE_DROP_CONTENT = new Set([
  'caption', 'wp_caption', 'embed', 'video', 'audio', 'playlist', 'gallery', 'vc_raw_html', 'vc_raw_js',
  'vc_video', 'vc_gmaps', 'spb_raw_html', 'spb_raw_js', 'spb_video', 'spb_gmaps', 'contact-form-7', 'code_snippet',
]);
const SHORTCODE_KNOWN = new Set([
  ...SHORTCODE_DROP_CONTENT, 'toc', 'ez-toc', 'lwptoc', 'wpforms', 'gravityform', 'ninja_form', 'mc4wp_form', 'rev_slider',
  'button', 'row', 'column', 'one_half', 'one_third', 'two_third', 'one_fourth', 'three_fourth', 'divider', 'spacer',
  'heading', 'icon', 'accordion', 'tabs', 'tab', 'toggle', 'sourcecode', 'youtube', 'vimeo', 'googlemaps', 'more',
]);
const SHORTCODE_PREFIX = /^(?:vc_|spb_|sf_|et_pb_|fusion_|av_|fl_|mk_|cs_|x_|wpb_|nectar_|tatsu_|elementor|rank_math|wp_|ez-toc)/;
const SHORTCODE_ATTRS = `(?:\\s+(?:"[^"]*"|'[^']*'|[^\\]"'])*)?`;
const SHORTCODE_TAG = new RegExp(`\\[(\\/?)([a-z][a-z0-9_-]*)(${SHORTCODE_ATTRS})\\s*\\/?\\]`, 'g');

/**
 * Removes WordPress shortcodes and page-builder wrappers. Wrapper tags are removed and their inner
 * prose is kept; shortcodes whose content is not prose (captions, embeds, raw HTML…) go completely.
 * Bracketed text that is not a shortcode ("[sic]", "[EO]n") is left alone.
 * @param {string} html
 * @returns {{ html: string, shortcodes: Record<string, number>, imagesDropped: number }}
 */
export function stripShortcodes(html) {
  let out = String(html ?? '');
  /** @type {Record<string, number>} */
  const shortcodes = {};
  let imagesDropped = 0;
  const count = (name) => {
    shortcodes[name] = (shortcodes[name] ?? 0) + 1;
  };
  const closed = new Set();
  for (const m of out.matchAll(/\[\/([a-z][a-z0-9_-]*)\]/g)) closed.add(m[1]);
  const isShortcode = (name, attrs) =>
    closed.has(name) || SHORTCODE_KNOWN.has(name) || SHORTCODE_PREFIX.test(name) || name.includes('_') || /=/.test(attrs ?? '');

  // 1. paired shortcodes whose content is dropped
  for (const name of SHORTCODE_DROP_CONTENT) {
    if (!closed.has(name)) continue;
    const escaped = name.replace(/[-]/g, '\\-');
    const pair = new RegExp(`\\[${escaped}(?=[\\s\\]])${SHORTCODE_ATTRS}\\s*\\]([\\s\\S]*?)\\[\\/${escaped}\\]`, 'g');
    out = out.replace(pair, (_all, inner) => {
      count(name);
      imagesDropped += (String(inner).match(/<img\b/gi) ?? []).length;
      return '';
    });
  }
  // 2. any other pair that only wraps an URL or an encoded blob
  out = out.replace(
    new RegExp(`\\[([a-z][a-z0-9_-]*)${SHORTCODE_ATTRS}\\s*\\]([^\\[\\]<]*?)\\[\\/\\1\\]`, 'g'),
    (all, name, inner) => {
      const value = String(inner).trim();
      if (/^https?:\/\/\S+$/.test(value) || /^[A-Za-z0-9+/=%_-]{40,}$/.test(value)) {
        count(name);
        return '';
      }
      return all;
    },
  );
  // 3. remaining opening / closing / self-closing tags: remove the tag, keep the inner text
  const seenOpen = new Set(Object.keys(shortcodes));
  out = out.replace(SHORTCODE_TAG, (all, slash, name, attrs) => {
    if (slash) {
      if (!seenOpen.has(name)) {
        seenOpen.add(name);
        count(name);
      }
      return '';
    }
    if (!isShortcode(name, attrs)) return all;
    seenOpen.add(name);
    count(name);
    return '';
  });
  return { html: out, shortcodes, imagesDropped };
}

const BLOCK_TAGS =
  'table|thead|tfoot|caption|colgroup|tbody|tr|td|th|div|dl|dd|dt|ul|ol|li|pre|blockquote|address|p|h[1-6]|hr|fieldset|legend|section|article|aside|header|footer|nav|figure|figcaption|details|summary';

/**
 * Minimal version of WordPress' wpautop(): classic-editor posts are stored without <p> tags, a
 * blank line separates paragraphs and a single line break is a <br>.
 */
export function autop(html) {
  /** @type {string[]} */
  const pres = [];
  let work = String(html ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/<pre\b[\s\S]*?<\/pre\s*>/gi, (pre) => {
      pres.push(pre);
      return `\n\n\u0004${pres.length - 1}\u0004\n\n`;
    })
    .replace(/<br\s*\/?>[ \t]*\n/gi, '<br />\n')
    .replace(new RegExp(`(<(?:${BLOCK_TAGS})(?:\\s[^>]*)?\\/?>)`, 'gi'), '\n\n$1')
    .replace(new RegExp(`(<\\/(?:${BLOCK_TAGS})\\s*>)`, 'gi'), '$1\n\n');
  const startsWithBlock = new RegExp(`^(?:<\\/?(?:${BLOCK_TAGS})[\\s/>]|\u0004)`, 'i');
  const trailingClosers = new RegExp(`((?:\\s*<\\/(?:${BLOCK_TAGS})\\s*>)+)$`, 'i');
  work = work
    .split(/\n[ \t]*\n\s*/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      if (startsWithBlock.test(chunk)) return chunk;
      const tail = trailingClosers.exec(chunk)?.[1] ?? '';
      const inner = (tail ? chunk.slice(0, chunk.length - tail.length) : chunk).trim();
      if (!inner) return tail.trim();
      return `<p>${inner.replace(/(?<!<br \/>)[ \t]*\n/g, '<br />\n')}</p>${tail}`;
    })
    .join('\n\n');
  return work.replace(/\u0004(\d+)\u0004/g, (_m, i) => pres[Number(i)] ?? '');
}

// ---- links -------------------------------------------------------------------------------------
/**
 * Default rule for links that must become plain text: pages that do not exist in phase 1
 * (/products/…, /synonyms/…, taxonomy archives, blog posts that are not part of the site).
 * @param {Iterable<string>} [knownBlogSlugs]
 * @returns {(path: string) => boolean}
 */
export function legacyLinkFilter(knownBlogSlugs) {
  const known = new Set(knownBlogSlugs ?? []);
  return (path) => {
    if (/^\/(?:products|synonyms|category|tag|author)(?:\/|$)/.test(path)) return true;
    const post = /^\/blog\/([^/]+)\/$/.exec(path);
    return Boolean(post && !known.has(post[1] ?? ''));
  };
}

const escapeDestination = (href) => href.replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');

/**
 * Classifies and rewrites one href.
 *  - internal (www.matangiindustries.com, http or https, or a root-relative path): site-relative path with a trailing slash
 *  - external: unchanged (absolute)
 *  - unlink: the link is dropped and its text kept (in-page anchors, wp-content, pages that do not exist)
 * @param {string} rawHref
 * @param {{ unlink?: (path: string) => boolean }} [options]
 * @returns {{ type: 'internal' | 'external' | 'unlink', href: string, reason?: string }}
 */
export function rewriteHref(rawHref, options = {}) {
  const href = String(rawHref ?? '').trim();
  if (!href) return { type: 'unlink', href: '', reason: 'empty href' };
  if (href.startsWith('#')) return { type: 'unlink', href, reason: 'in-page anchor' };
  if (/^(?:javascript|data|vbscript|file):/i.test(href)) return { type: 'unlink', href: href.split(':')[0] + ':', reason: 'unsafe scheme' };
  if (/^(?:mailto|tel|sms):/i.test(href)) return { type: 'external', href: escapeDestination(href) };
  let url;
  try {
    url = new URL(href, `${SITE_ORIGIN}/`);
  } catch {
    return { type: 'unlink', href, reason: 'invalid URL' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { type: 'external', href: escapeDestination(href) };
  if (/wp-content/i.test(href)) return { type: 'unlink', href: url.pathname, reason: 'wp-content file (not migrated)' };
  if (!INTERNAL_HOSTS.has(url.hostname.toLowerCase())) {
    return { type: 'external', href: escapeDestination(href.startsWith('//') ? `https:${href}` : href) };
  }
  let path = url.pathname.replace(/\/{2,}/g, '/');
  if (/^\/(?:wp-admin|wp-includes|wp-json|cdn-cgi)(?:\/|$)|^\/wp-[a-z-]+\.php$/.test(path)) {
    return { type: 'unlink', href: path, reason: 'WordPress system URL' };
  }
  const last = path.split('/').pop() ?? '';
  if (!path.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(last)) path += '/';
  if (options.unlink?.(path)) return { type: 'unlink', href: path, reason: 'page does not exist in phase 1' };
  return { type: 'internal', href: escapeDestination(path + url.search + url.hash) };
}

// ---- HTML -> Markdown --------------------------------------------------------------------------
const CELL = '\u0001';
const ROW = '\u0002';
const CAPTION = '\u0003';
const REMOVED_BLOCK_CLASS =
  /^(?:ez-toc|toc_container|toc_list|lwptoc|rank-math-toc|wp-block-rank-math-toc-block|table-of-contents|wp-block-table-of-contents|wp-block-yoast-seo-table-of-contents|sharedaddy|sd-sharing|addtoany|a2a_kit|social-share|share-buttons|post-share|heateor|related-posts|relatedposts|jp-relatedposts|yarpp|author-box|author-bio|post-navigation|nav-links|wpcf7|screen-reader-text)/i;
const SUPERSCRIPT = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', n: 'ⁿ' };
const SUBSCRIPT = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', n: 'ₙ' };

const hasAncestor = (node, name) => {
  for (let p = node.parentNode; p; p = p.parentNode) if (p.nodeName === name) return true;
  return false;
};
const cellText = (content) =>
  String(content).replace(/\u00a0/g, ' ').trim().replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|');

function renderTable(content, node) {
  let caption = '';
  let rest = content;
  const captionEnd = content.indexOf(CAPTION);
  if (captionEnd !== -1) {
    caption = content.slice(0, captionEnd).trim();
    rest = content.slice(captionEnd + 1);
  }
  const rows = rest
    .split(ROW)
    .map((row) => row.split(CELL).slice(0, -1))
    .filter((cells) => cells.length > 0);
  if (rows.length === 0) return caption ? `\n\n${caption}\n\n` : '';
  // A table inside a table cell cannot be a GFM table: keep its text only.
  if (hasAncestor(node, 'TABLE')) return rows.map((cells) => cells.filter(Boolean).join(' ')).join(' ');
  const width = Math.max(...rows.map((cells) => cells.length));
  if (width === 1 && rows.length === 1) return `\n\n${caption ? caption + '\n\n' : ''}${rows[0]?.[0] ?? ''}\n\n`;
  const line = (cells) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
  const [header, ...body] = rows;
  const table = [line(header ?? []), `| ${Array.from({ length: width }, () => '---').join(' | ')} |`, ...body.map(line)];
  return `\n\n${caption ? caption + '\n\n' : ''}${table.join('\n')}\n\n`;
}

/**
 * Converts WordPress post HTML to Markdown for content/blog/*.mdx.
 * @param {string} html
 * @param {{ unlink?: (path: string) => boolean }} [options]
 * @returns {{ markdown: string, report: ConversionReport }}
 */
export function htmlToMarkdown(html, options = {}) {
  /** @type {ConversionReport} */
  const report = { shortcodes: {}, imagesDropped: 0, blocksRemoved: 0, internalLinks: 0, unlinked: [] };

  const stripped = stripShortcodes(sanitizeHtml(html));
  report.shortcodes = stripped.shortcodes;
  report.imagesDropped += stripped.imagesDropped;
  const prepared = autop(stripped.html);

  const service = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '_',
    strongDelimiter: '**',
    linkStyle: 'inlined',
  });
  service.remove(['script', 'style', 'iframe', 'form', 'noscript', 'template', 'object', 'embed', 'video', 'audio', 'button', 'select', 'textarea']);

  // Table of contents, share buttons, related-post teasers, author boxes.
  service.addRule('removedBlocks', {
    filter: (node) => {
      const tokens = `${node.getAttribute?.('class') ?? ''} ${node.getAttribute?.('id') ?? ''}`.split(/\s+/);
      return tokens.some((token) => REMOVED_BLOCK_CLASS.test(token));
    },
    replacement: () => {
      report.blocksRemoved++;
      return '';
    },
  });

  // Images are not migrated in the body.
  service.addRule('image', {
    filter: ['img', 'picture', 'source'],
    replacement: (_content, node) => {
      if (node.nodeName === 'IMG') report.imagesDropped++;
      return '';
    },
  });
  service.addRule('imageCaption', {
    filter: (node) => node.nodeName === 'FIGCAPTION' && (node.parentNode?.getElementsByTagName?.('img').length ?? 0) > 0,
    replacement: () => '',
  });

  // Headings: the template owns the H1, so the highest level in the body is H2 and a heading is
  // never more than one level deeper than the heading before it.
  /** @type {number[]} */
  const stack = [];
  service.addRule('heading', {
    filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
    replacement: (content, node) => {
      let title = String(content).replace(/\s*\n\s*/g, ' ').trim();
      const bold = /^\*\*(.+)\*\*$/.exec(title);
      if (bold && !bold[1]?.includes('**')) title = bold[1] ?? title;
      title = title.replace(/^(\d+)\\\. /, '$1. ');
      if (!title) return '';
      const original = Number(node.nodeName.charAt(1));
      while (stack.length && (stack[stack.length - 1] ?? 0) >= original) stack.pop();
      stack.push(original);
      const level = Math.min(stack.length + 1, 6);
      return `\n\n${'#'.repeat(level)} ${title}\n\n`;
    },
  });

  service.addRule('listItem', {
    filter: 'li',
    replacement: (content, node) => {
      let prefix = '- ';
      const parent = node.parentNode;
      if (parent?.nodeName === 'OL') {
        const start = parent.getAttribute('start');
        const index = Array.prototype.indexOf.call(parent.children, node);
        prefix = `${start ? Number(start) + index : index + 1}. `;
      }
      const isParagraph = /\n$/.test(content);
      const body = String(content).replace(/^\n+/, '').replace(/\n+$/, '') + (isParagraph ? '\n' : '');
      return prefix + body.replace(/\n/gm, '\n' + ' '.repeat(prefix.length)) + (node.nextSibling ? '\n' : '');
    },
  });

  service.addRule('link', {
    filter: 'a',
    replacement: (content, node) => {
      if (!String(content).trim()) return '';
      const href = node.getAttribute('href');
      if (!href) return content;
      const result = rewriteHref(href, options);
      if (result.type === 'unlink') {
        report.unlinked.push({ text: markdownToPlainText(content), href: result.href, reason: result.reason ?? '' });
        return content;
      }
      if (result.type === 'internal') report.internalLinks++;
      return `[${String(content).replace(/\s*\n\s*/g, ' ')}](${result.href})`;
    },
  });

  // sub/sup: keep chemical formulae and exponents readable (H₂O, 10⁻³).
  const scriptRule = (map) => (content, node) => {
    const value = String(node.textContent ?? '').trim();
    return value && [...value].every((ch) => Object.hasOwn(map, ch)) ? [...value].map((ch) => map[ch]).join('') : content;
  };
  service.addRule('sub', { filter: 'sub', replacement: scriptRule(SUBSCRIPT) });
  service.addRule('sup', { filter: 'sup', replacement: scriptRule(SUPERSCRIPT) });

  // GFM pipe tables (no plugin): header row = the first row (<th> row when there is one).
  service.addRule('tableCell', { filter: ['th', 'td'], replacement: (content) => cellText(content) + CELL });
  service.addRule('tableRow', { filter: 'tr', replacement: (content) => content + ROW });
  service.addRule('tableSection', { filter: ['thead', 'tbody', 'tfoot'], replacement: (content) => content });
  service.addRule('tableColumns', { filter: ['colgroup', 'col'], replacement: () => '' });
  service.addRule('tableCaption', { filter: 'caption', replacement: (content) => cellText(content).replace(/\\\|/g, '|') + CAPTION });
  service.addRule('table', { filter: 'table', replacement: renderTable });

  let markdown = service.turndown(prepared);
  markdown = markdown
    .replace(/[\u0001-\u0004]/g, '')
    .replace(/\u00a0/g, ' ')
    // no bare wp-content URL may survive in the text either
    .replace(/(?:https?:)?\/\/[^\s)\]]*wp-content[^\s)\]]*/gi, '')
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : /^(?:>\s*)+$/.test(line) ? line.trimEnd() : line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { markdown, report };
}

// ---- front matter ------------------------------------------------------------------------------
/** "seo.title" rule of plan/08 §2.1: post title when ≤ 39 characters, else the title alone (absolute). */
export function seoFor(title, description) {
  return title.length <= MAX_SEO_TITLE
    ? { title, description }
    : { title, absoluteTitle: true, description };
}

/**
 * Serialises a post file: "---\nYAML\n---\n\n<Markdown>\n". Key order is fixed, so the output is stable.
 * @param {BlogFrontMatter} frontMatter
 * @param {string} body
 */
export function serializePost(frontMatter, body) {
  const ordered = {};
  for (const key of ['title', 'slug', 'date', 'updated', 'categories', 'related', 'image', 'excerpt', 'seo', 'source', 'placeholders']) {
    if (frontMatter[key] !== undefined) ordered[key] = frontMatter[key];
  }
  const doc = new Document(ordered);
  visit(doc, {
    Seq(_key, node) {
      node.flow = true;
    },
  });
  const yaml = doc.toString({ lineWidth: 0, flowCollectionPadding: false });
  return `---\n${yaml}---\n\n${String(body).trim()}\n`;
}

/**
 * Converts one published post of the export.
 * @param {WxrItem} item
 * @param {ConvertContext} [context]
 * @returns {ConvertedPost}
 */
export function convertPost(item, context = {}) {
  const slug = SLUG_RE.test(item.slug) ? item.slug : kebabCase(decodeURIComponentSafe(item.slug) || item.title);
  const { markdown, report } = htmlToMarkdown(item.contentHtml, { unlink: legacyLinkFilter(context.knownBlogSlugs) });
  const title = item.title || slug;
  const categories = cleanCategories(item.categories);
  const excerpt =
    makeExcerpt(htmlToPlainText(stripShortcodes(item.excerptHtml).html)) || makeExcerpt(firstParagraphText(markdown)) || makeExcerpt(title);

  let imageFile = null;
  let imageSource = 'none';
  const thumbnailUrl = item.thumbnailId ? context.attachments?.get(item.thumbnailId) : undefined;
  if (thumbnailUrl) {
    imageFile = fileNameFromUrl(thumbnailUrl);
    imageSource = '_thumbnail_id';
  } else {
    // "Posts only" exports carry no attachment items: fall back to the first image of the body.
    const files = [...(context.imageFiles ?? [])];
    const first = imageFileNames(item.contentHtml).find((name) => imageIdForFile(name, files));
    if (first) {
      imageFile = first;
      imageSource = 'first-body-image';
    }
  }

  /** @type {BlogFrontMatter} */
  const frontMatter = {
    title,
    slug,
    date: item.date,
    ...(item.modified && item.modified !== item.date ? { updated: item.modified } : {}),
    categories,
    related: suggestRelated({ categories, title }, { markets: context.markets, chemistries: context.chemistries }),
    image: imageIdForFile(imageFile, context.imageFiles),
    excerpt,
    seo: seoFor(title, excerpt),
    source: 'wordpress-export',
    placeholders: [],
  };
  return { slug, originalSlug: item.slug, frontMatter, body: markdown, file: serializePost(frontMatter, markdown), report, imageFile, imageSource };
}

function decodeURIComponentSafe(value) {
  try {
    return decodeURIComponent(String(value ?? ''));
  } catch {
    return String(value ?? '');
  }
}

/**
 * Whole export -> converted posts (published posts only) plus the counts for the log.
 * @param {string} xml
 * @param {ConvertContext} [context]
 */
export function convertWxr(xml, context = {}) {
  const items = parseWxr(xml);
  const { posts: published, skippedByType, skippedByStatus } = selectPublishedPosts(items);
  const attachments = context.attachments ?? attachmentUrlsById(items);
  const knownBlogSlugs = new Set([...(context.knownBlogSlugs ?? []), ...published.map((p) => p.slug)]);
  const posts = published.map((item) => convertPost(item, { ...context, attachments, knownBlogSlugs }));
  return { itemCount: items.length, publishedCount: published.length, posts, skippedByType, skippedByStatus };
}

// ---- redirect map ------------------------------------------------------------------------------
/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, CRLF). @returns {string[][]} */
export function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const source = String(csvText ?? '').replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Blog post slugs of the redirect map (rows with seed_type=post, new_url "/blog/<slug>/"). @returns {string[]} */
export function postSlugsFromRedirectCsv(csvText) {
  const [header, ...rows] = parseCsv(csvText);
  if (!header) return [];
  const newUrl = header.indexOf('new_url');
  const seedType = header.indexOf('seed_type');
  if (newUrl === -1 || seedType === -1) return [];
  const slugs = new Set();
  for (const row of rows) {
    if ((row[seedType] ?? '').trim() !== 'post') continue;
    const m = /^\/blog\/([^/]+)\/?$/.exec((row[newUrl] ?? '').trim());
    if (m?.[1]) slugs.add(m[1]);
  }
  return [...slugs].sort();
}

/** @param {Iterable<string>} written @param {Iterable<string>} mapSlugs */
export function compareSlugs(written, mapSlugs) {
  const a = new Set(written);
  const b = new Set(mapSlugs);
  return {
    notInMap: [...a].filter((slug) => !b.has(slug)).sort(),
    missingFromExport: [...b].filter((slug) => !a.has(slug)).sort(),
  };
}

// ---- one captured post (audit HTML) ------------------------------------------------------------
/** Inner HTML of the first <tag class="… className …"> element (nesting-aware). */
export function extractElementByClass(html, className, tag = 'div') {
  const source = String(html ?? '');
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const open = new RegExp(`<${tag}\\b[^>]*\\bclass\\s*=\\s*(["'])(?:[^"']*\\s)?${escaped}(?:\\s[^"']*)?\\1[^>]*>`, 'i').exec(source);
  if (!open) return null;
  const start = open.index + open[0].length;
  const token = new RegExp(`<${tag}\\b[^>]*>|<\\/${tag}\\s*>`, 'gi');
  token.lastIndex = start;
  let depth = 1;
  for (let m = token.exec(source); m; m = token.exec(source)) {
    if (m[0][1] === '/') {
      depth--;
      if (depth === 0) return source.slice(start, m.index);
    } else depth++;
  }
  return source.slice(start);
}

/** content="" of <meta property|name="key">, in document order. @returns {string[]} */
export function metaContents(html, key) {
  const out = [];
  for (const tag of String(html ?? '').match(/<meta\b[^>]*>/gi) ?? []) {
    const attr = (name) => {
      const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
      return m ? decodeEntities(m[1] ?? m[2] ?? '') : null;
    };
    if (attr('property') === key || attr('name') === key) {
      const content = attr('content');
      if (content !== null) out.push(content.trim());
    }
  }
  return out;
}

/**
 * Reads one captured blog post page of the old site (audit/02_pages/blog__<slug>/source.html).
 * The HTML is treated as text only.
 * @param {string} html
 */
export function extractAuditPost(html) {
  const safe = String(html ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const h1 = /<h1\b[^>]*\bclass\s*=\s*["'][^"']*\bblog-name\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i.exec(safe) ?? /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(safe);
  return {
    title: h1 ? htmlToPlainText(h1[1]) : '',
    date: (metaContents(html, 'article:published_time')[0] ?? '').slice(0, 10),
    updated: (metaContents(html, 'article:modified_time')[0] ?? '').slice(0, 10),
    description: metaContents(html, 'description')[0] ?? '',
    sections: metaContents(html, 'article:section'),
    contentHtml: extractElementByClass(safe, 'blog-content-container') ?? '',
  };
}

/**
 * Builds the post file for a captured page.
 * @param {string} html
 * @param {{ slug: string, source: string, markets?: Iterable<string>, chemistries?: Iterable<string>, imageFiles?: Iterable<string>, knownBlogSlugs?: Iterable<string> }} context
 * @returns {ConvertedPost}
 */
export function convertAuditPost(html, context) {
  const page = extractAuditPost(html);
  if (!page.title) throw new Error('no <h1> found in the captured page');
  if (!page.contentHtml.trim()) throw new Error('no <div class="blog-content-container"> found in the captured page');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(page.date)) throw new Error('no article:published_time found in the captured page');
  const { markdown, report } = htmlToMarkdown(page.contentHtml, { unlink: legacyLinkFilter(context.knownBlogSlugs) });
  const categories = cleanCategories(page.sections);
  const excerpt = makeExcerpt(page.description) || makeExcerpt(firstParagraphText(markdown)) || makeExcerpt(page.title);
  const files = [...(context.imageFiles ?? [])];
  const imageFile = imageFileNames(page.contentHtml).find((name) => imageIdForFile(name, files)) ?? null;
  /** @type {BlogFrontMatter} */
  const frontMatter = {
    title: page.title,
    slug: context.slug,
    date: page.date,
    ...(page.updated && page.updated !== page.date ? { updated: page.updated } : {}),
    categories,
    related: suggestRelated({ categories, title: page.title }, { markets: context.markets, chemistries: context.chemistries }),
    image: imageIdForFile(imageFile, files),
    excerpt,
    seo: seoFor(page.title, excerpt),
    source: [context.source],
    placeholders: [],
  };
  return {
    slug: context.slug,
    originalSlug: context.slug,
    frontMatter,
    body: markdown,
    file: serializePost(frontMatter, markdown),
    report,
    imageFile,
    imageSource: imageFile ? 'first-body-image' : 'none',
  };
}
