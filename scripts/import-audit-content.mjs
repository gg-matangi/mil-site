// Deterministic importer: audit Markdown (../audit/02_pages/<folder>/content.md) -> content files.
//
//   node scripts/import-audit-content.mjs --collection chemistries   rewrites the 28 content/chemistries/*.mdx
//   node scripts/import-audit-content.mjs --collection markets       rewrites the 8 content/markets/*.mdx
//   node scripts/import-audit-content.mjs --verify chemistries       checks the content files against plan/08 §2.3
//   node scripts/import-audit-content.mjs --verify markets           checks the content files against plan/04 §2.2, plan/08 §3
//   (add --strict to --verify to also fail on the ACCEPTED_DEVIATIONS listed below)
//
// Rules (plan/01 §3, plan/08 §1.3): wording is copied verbatim; only the typos in TYPO_FIXES are corrected
// and only the exact-string edits in CLAIM_EDITS (unsupported superlatives / client claims, plan/01 §2)
// are applied; links and images are reduced to plain text; nothing is invented, summarised or reworded.
// The metadata already present in each content file (slug, title, symbol, number, seo, ...) is authoritative
// and is kept as it is: the importer reads the current content file for metadata and the audit for text,
// so it can be run again at any time.
// The audit text is untrusted scraped data: it is only read as text and never executed.
// The parser fails loudly (exit 1, file + reason) on any structure it does not expect. Pages that really
// deviate are handled by the explicit special cases marked "SPECIAL CASE" below.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

const siteRoot = path.resolve(import.meta.dirname, '..');
const auditRoot = path.resolve(import.meta.dirname, '..', '..', 'audit');
const pagesDir = path.join(auditRoot, '02_pages');
const contentDir = path.join(siteRoot, 'content');
const SITE_URL = 'https://www.matangiindustries.com';
const AUDIT_PREFIX = 'audit/02_pages/';

// ================================================================================================
// Data embedded from the plan
// ================================================================================================

const MARKET_SLUGS = [
  'agrochemicals',
  'personal-and-home-care',
  'paints-and-pigments',
  'textile',
  'food-additives',
  'lube-additives',
  'oil-and-gas',
  'industrial-care',
];

/** plan/08_content_and_assets_map.md §2.3: slug -> [markets, variants, faqs]. */
const CHEMISTRY_PLAN = {
  'fatty-alcohol-ethoxylate': [['agrochemicals', 'oil-and-gas', 'paints-and-pigments', 'personal-and-home-care', 'textile'], 87, 5],
  'branched-fatty-alcohol-ethoxylate': [['agrochemicals', 'industrial-care', 'oil-and-gas', 'paints-and-pigments', 'personal-and-home-care', 'textile'], 27, 5],
  'acid-ethoxylate': [['personal-and-home-care'], 4, 5],
  'ethoxylated-amine': [['agrochemicals', 'food-additives', 'industrial-care', 'textile'], 26, 4],
  'stearyl-alcohol-propoxylate': [['agrochemicals', 'industrial-care', 'paints-and-pigments', 'personal-and-home-care'], 2, 5],
  'alkyl-phenol-ethoxylated': [['personal-and-home-care', 'textile'], 45, 5],
  'phenol-ethoxylate': [['agrochemicals'], 1, 5],
  'butylphenol-ethoxylate': [['agrochemicals', 'industrial-care', 'oil-and-gas', 'paints-and-pigments', 'textile'], 3, 5],
  'card-phenol-ethoxylate': [['agrochemicals', 'industrial-care', 'oil-and-gas', 'paints-and-pigments', 'textile'], 10, 5],
  'toludine-ethoxylate': [['agrochemicals', 'industrial-care', 'paints-and-pigments', 'textile'], 6, 5],
  'castor-oil-ethoxylate': [['agrochemicals', 'food-additives', 'personal-and-home-care', 'textile'], 23, 5],
  'peg-hydrogenated-castor-oil': [['food-additives', 'personal-and-home-care', 'textile'], 8, 5],
  'glycerine-ethoxylate': [['agrochemicals', 'industrial-care', 'personal-and-home-care', 'textile'], 2, 5],
  'sorbitol-ethoxylate': [['agrochemicals', 'industrial-care', 'lube-additives', 'personal-and-home-care', 'textile'], 3, 5],
  'sorbitan-ester': [['agrochemicals', 'food-additives', 'industrial-care', 'personal-and-home-care'], 7, 5],
  'ethoxylated-sorbitan-ester': [['agrochemicals', 'food-additives', 'personal-and-home-care'], 11, 4],
  'glyceryl-ester': [['food-additives', 'industrial-care', 'paints-and-pigments', 'personal-and-home-care', 'textile'], 7, 5],
  'peg-esters': [['agrochemicals', 'food-additives', 'personal-and-home-care'], 23, 5],
  'speciality-ester': [['personal-and-home-care'], 3, 5],
  peg: [['industrial-care', 'personal-and-home-care', 'textile'], 19, 5],
  'eopo-block-copolymer': [['agrochemicals', 'industrial-care', 'personal-and-home-care', 'textile'], 36, 4],
  'anionic-surfactants': [['agrochemicals', 'paints-and-pigments', 'personal-and-home-care'], 16, 5],
  'phosphate-ester': [['agrochemicals', 'paints-and-pigments', 'personal-and-home-care'], 25, 5],
  'mild-surfactants': [['personal-and-home-care'], 3, 5],
  phenoxyethanol: [['paints-and-pigments', 'personal-and-home-care', 'textile'], 12, 5],
  'phenoxyethanol-blends': [['industrial-care', 'paints-and-pigments', 'personal-and-home-care'], 9, 5],
  resin: [['agrochemicals', 'industrial-care', 'oil-and-gas', 'paints-and-pigments', 'textile'], 1, 5],
  'resin-ethoxylates': [['industrial-care', 'paints-and-pigments', 'personal-and-home-care', 'textile'], 1, 5],
};

/**
 * Counts in the plan table that cannot be reproduced from the audit text. `--verify` accepts exactly the
 * value given here (and prints a DEVIATION line); `--verify --strict` fails on them. Nothing is faked in
 * the content files to reach the plan number.
 *   resin / faqs: audit/02_pages/chemistry__resin/content.md has five "####" FAQ headings, but the fifth
 *   (last line of the file) is empty: no question text and no answer. Four real FAQs exist.
 */
const ACCEPTED_DEVIATIONS = {
  resin: { faqs: { actual: 4, reason: 'the 5th "####" FAQ heading in the audit page is empty (no question, no answer)' } },
};

/** The page merged into ethoxylated-sorbitan-ester (plan/04 §3, plan/08 §2.3). */
const MERGES = { 'ethoxylated-sorbitan-ester': ['chemistries__polysorbates'] };

/**
 * plan/04_information_architecture.md §2.2 (order of the sections per market) joined with
 * plan/08_content_and_assets_map.md §3 (audit folder suffix -> section id; alias id where the old slug
 * differs). Each entry: [section id, audit folder suffix]. 48 sections in total.
 */
const MARKET_SECTIONS = {
  agrochemicals: [
    ['emulsifiers', 'emulsifiers-agro-chemicals-and-surfactants'],
    ['wetting-agents', 'wetting-agents'],
    ['adjuvants', 'adjuvants'],
    ['ready-to-use-surfactants', 'ready-to-use-surfactants'],
  ],
  'personal-and-home-care': [
    ['preservatives', 'preservatives'],
    ['viscosity-modifiers', 'viscosity-modifiers'],
    ['emollients', 'emollients'],
    ['emulsifiers', 'emulsifiers'],
    ['naturals', 'naturals'],
    ['surfactants', 'surfactants'],
    ['care-ingredients', 'care-ingredients'],
    ['solubilizers', 'solubilizers'],
  ],
  'paints-and-pigments': [
    ['pigment-dispersants', 'pigment-dispersants'],
    ['reactive-surfactants-for-alkyds', 'reactive-surfactants-for-alkyds'],
    ['latex-surfactants', 'latex-surfactants'],
    ['emulsion-polymerization', 'emulsion-polymerization'],
  ],
  textile: [
    ['emulsifiers', 'emulsifiers-textile'],
    ['lubricants', 'lubricants'],
    ['antistats', 'antistats'],
    ['wetting-agents', 'wetting-agents-textile'],
    ['scouring-agents', 'scouring-agents'],
    ['softening-agents', 'softening-agents'],
  ],
  'food-additives': [
    ['ethoxylate', 'ethoxylate'],
    ['glycerol-esters', 'glycerol-esters'],
    ['sorbitan-esters', 'sorbitan-esters'],
    ['eo-po-copolymer', 'eo-po-copolymer'],
  ],
  'lube-additives': [
    ['emulsifiers-for-minerals', 'emulsifiers-for-minerals'],
    ['degreasing-agents', 'degreasing-agents'],
    ['corrosion-inhibitors', 'corrosion-inhibitors'],
    ['eo-po-adducts', 'eo-po-adducts'],
    ['specialities', 'specialities'],
  ],
  'oil-and-gas': [
    ['fluid-loss-control-additives', 'fluid-loss-control-additives'],
    ['defoamers', 'defoamers'],
    ['primary-emulsifier', 'primary-emulsifier'],
    ['production-treatment-chemicals', 'production-treatment-chemicals'],
    ['shale-stabilizers', 'shale-stabilizers'],
    ['oil-based-mud-additives', 'oil-based-mud-additives'],
    ['corrosion-inhibitors', 'corrosion-inhibitors-oil-and-gas'],
    ['viscosifiers', 'viscosifiers'],
    ['secondary-emulsifier', 'secondary-emulsifier'],
    ['drilling-detergents', 'drilling-detergents'],
    ['biocides', 'biocides'],
    ['commercial-chemicals', 'commercial-chemicals-oil-and-gas'],
  ],
  'industrial-care': [
    ['amine-oxides', 'amine-oxides'],
    ['anionics', 'anionics'],
    ['phosphate-ester', 'phosphate-ester'],
    ['alkanolamides', 'alkoanolamides'],
    ['nonionic-surfactants', 'noionic-surfactants'],
  ],
};
const aliasIdsFor = (id, folder) => (folder === id ? [] : [folder]);

/** Formulation types of the agrochemicals tables (task brief): abbreviation in the audit heading -> id. */
const FORMULATION_IDS = { EC: 'ec', SL: 'sl', SC: 'sc', EW: 'ew', 'SP & GR': 'sp-gr', WDG: 'wdg', WP: 'wp', CS: 'cs' };
const REQUIRED_FORMULATION_IDS = Object.values(FORMULATION_IDS);

/**
 * The only spelling changes allowed. Applied to every imported text.
 * First five: plan/01 §3. Last three: obvious scrape/typing errors approved by the coordinator
 * (no change of meaning):
 *   - "Disttibution";
 *   - a CAS number glued onto a variant name ("9016-45-9Nonyl phenol ethoxylate 10"): the name is kept
 *     without the CAS number (OWNER decides whether CAS numbers are shown at all);
 *   - "LA 4 ЕО 9 PO" where "ЕО" is typed with the Cyrillic letters U+0415 U+041E instead of Latin "EO".
 */
const TYPO_FIXES = [
  ['devisions', 'divisions'],
  ['Alkoanolamides', 'Alkanolamides'],
  ['Noionic', 'Nonionic'],
  ['noionic', 'nonionic'],
  ['We specifically specializes', 'We specialise'],
  ['Disttibution', 'Distribution'],
  ['9016-45-9Nonyl phenol ethoxylate 10', 'Nonyl phenol ethoxylate 10'],
  ['LA 4 ЕО 9 PO', 'LA 4 EO 9 PO'],
];

/**
 * Unsupported superlatives and client claims (plan/01 §2, column "Never use": "leading", client names
 * or claims). This is the ONE list of wording edits beyond TYPO_FIXES. Each entry is an exact-string
 * edit on one field of one content file, applied after extraction. The import FAILS if `find` is no
 * longer present exactly once in that field, so nobody edits blind when the audit text changes.
 * `replace: ''` removes the text; paragraph spacing is tidied afterwards.
 */
const CLAIM_EDITS = [
  {
    collection: 'chemistries',
    slug: 'sorbitan-ester',
    field: 'intro',
    find: 'Matangi Industries is a leading manufacturer and supplier of',
    replace: 'Matangi Industries is a manufacturer and supplier of',
    why: '"leading" is an unsupported superlative',
  },
  {
    collection: 'chemistries',
    slug: 'sorbitan-ester',
    field: 'intro',
    find: 'Trusted by leading brands across pharmaceutical, food, cosmetic, and industrial sectors, our Sorbitan Esters offer consistent performance in even the most demanding formulations.',
    replace: '',
    why: 'client claim ("Trusted by leading brands …"): the whole sentence is removed',
  },
];

// ================================================================================================
// Helpers
// ================================================================================================

class ImportError extends Error {
  constructor(file, reason) {
    super(`${file}: ${reason}`);
    this.file = file;
    this.reason = reason;
  }
}

const notes = [];
const note = (text) => notes.push(text);
const typoCounts = new Map();

const normaliseSpaces = (s) =>
  s
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();

/** Markdown links and images -> plain text (link text is kept, images are dropped). */
function stripLinks(s) {
  return s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
}

function fixTypos(s) {
  let out = s;
  for (const [from, to] of TYPO_FIXES) {
    const parts = out.split(from);
    if (parts.length > 1) {
      typoCounts.set(from, (typoCounts.get(from) || 0) + parts.length - 1);
      out = parts.join(to);
    }
  }
  return out;
}

/** Final form of every imported string: no links, single spaces, trimmed, listed typos fixed. */
const plain = (s) => fixTypos(normaliseSpaces(stripLinks(s)));

/** For de-duplication when merging: lowercase, punctuation and whitespace collapsed. */
const dedupeKey = (s) =>
  normaliseSpaces(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const auditRel = (folder) => `${AUDIT_PREFIX}${folder}/content.md`;
const auditFile = (folder) => path.join(pagesDir, folder, 'content.md');

/**
 * Reads one audit content.md and returns its non-empty lines as { n, text } (n = 1-based line number).
 * Skips the leading HTML comment and breadcrumb, and cuts the shared site footer (it starts at the line
 * containing "![bdr02]" or "Let's get started!").
 */
function readAuditLines(folder) {
  const rel = auditRel(folder);
  const file = auditFile(folder);
  if (!fs.existsSync(file)) throw new ImportError(rel, 'audit file not found');
  const raw = fs.readFileSync(file, 'utf8').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const all = raw.split('\n').map((text, idx) => ({ n: idx + 1, text: normaliseSpaces(text) }));
  const footerAt = all.findIndex((l) => l.text.includes('![bdr02]') || l.text.includes("Let's get started!"));
  const lines = (footerAt === -1 ? all : all.slice(0, footerAt)).filter((l) => l.text !== '');
  if (!lines.length || !/^<!-- source: \S+ \|.*-->$/.test(lines[0].text)) {
    throw new ImportError(rel, 'first line is not the expected "<!-- source: ... -->" comment');
  }
  let start = 1;
  // Breadcrumb block of the old theme: a lone "__" and a "[Home](...) > ..." line.
  if (lines[start]?.text === '__') start++;
  if (lines[start] && /^\[Home\]\(/.test(lines[start].text)) start++;
  return { rel, lines: lines.slice(start) };
}

/** Small cursor over the lines of one page with "fail loudly" helpers. */
function cursor(rel, lines) {
  let i = 0;
  const describe = (l) => (l ? `line ${l.n}: "${l.text.length > 90 ? `${l.text.slice(0, 90)}…` : l.text}"` : 'end of page');
  const c = {
    peek: () => lines[i],
    text: () => lines[i]?.text,
    done: () => i >= lines.length,
    next: () => lines[i++],
    fail(reason, l = lines[i]) {
      throw new ImportError(rel, `${reason} (${describe(l)})`);
    },
    /** Consumes the current line when it matches; returns the match or null. */
    accept(re) {
      const m = lines[i] && re.exec(lines[i].text);
      if (m) i++;
      return m || null;
    },
    /** Consumes the current line, which must match. */
    expect(re, what) {
      const m = c.accept(re);
      if (!m) c.fail(`expected ${what}`);
      return m;
    },
    is: (re) => Boolean(lines[i] && re.test(lines[i].text)),
  };
  return c;
}

const RE_HEADING = /^#{1,6}(\s|$)/;
const RE_PRODUCT_ROW = /^\[(.*)\]\((\S+)\)\|\s*\[View\]\((\S+)\)$/;
const RE_TABLE_RULE = /^---(\|---)+$/;

/** "## Related Blog" block (image, "## title", "[Read More](url)" repeated). Not imported. */
function skipRelatedBlog(c) {
  if (!c.accept(/^## Related Blog$/)) return 0;
  let posts = 0;
  while (c.is(/^!\[[^\]]*\]\(\S+\)$/)) {
    c.next();
    c.expect(/^## \S/, 'a "## <post title>" line in the Related Blog block');
    c.expect(/^\[Read More\]\(\S+\)$/, 'a "[Read More](url)" line in the Related Blog block');
    posts++;
  }
  if (!posts) c.fail('"## Related Blog" without any post');
  return posts;
}

/** Rows "[Name](url)| [View](url)" -> [{ name, url }]. */
function readProductRows(c) {
  const rows = [];
  let m;
  while ((m = c.accept(RE_PRODUCT_ROW))) {
    if (m[2] !== m[3]) c.fail(`product row with two different URLs ("${m[2]}" / "${m[3]}")`, undefined);
    const name = plain(m[1]);
    if (!name) c.fail('product row with an empty name');
    rows.push({ name, url: m[2] });
  }
  return rows;
}

const unique = (list) => [...new Set(list)];

// ---- content files ------------------------------------------------------------------------------

function readContentFile(collection, slug) {
  const file = path.join(contentDir, collection, `${slug}.mdx`);
  const rel = `content/${collection}/${slug}.mdx`;
  if (!fs.existsSync(file)) throw new ImportError(rel, 'content file not found');
  const raw = fs.readFileSync(file, 'utf8');
  const text = raw.replace(/^\ufeff/, '').replace(/\r\n/g, '\n');
  if (!text.startsWith('---\n')) throw new ImportError(rel, 'file must start with a "---" front matter fence');
  const end = text.indexOf('\n---', 4);
  if (end === -1) throw new ImportError(rel, 'front matter is not closed with "---"');
  const after = text.indexOf('\n', end + 1);
  const data = parseYaml(text.slice(4, end + 1));
  if (!data || typeof data !== 'object') throw new ImportError(rel, 'front matter is not a YAML mapping');
  if (data.slug !== slug) throw new ImportError(rel, `slug "${data.slug}" does not equal the file name`);
  return { file, rel, raw: text, data, body: after === -1 ? '' : text.slice(after + 1) };
}

function writeContentFile(file, data, body) {
  fs.writeFileSync(file, `---\n${stringifyYaml(data, { lineWidth: 0 })}---\n${body}`, 'utf8');
}

function listSlugs(collection) {
  const dir = path.join(contentDir, collection);
  if (!fs.existsSync(dir)) throw new ImportError(`content/${collection}`, 'directory not found');
  return fs
    .readdirSync(dir)
    .filter((n) => n.endsWith('.mdx'))
    .map((n) => n.replace(/\.mdx$/, ''))
    .sort();
}

/** No imported string may still hold Markdown link/image syntax or an old-site URL. */
function assertPlainText(rel, value, trail = '') {
  if (typeof value === 'string') {
    if (/\]\(|!\[|\*\*|https?:\/\//.test(value)) {
      throw new ImportError(rel, `field ${trail} still contains Markdown or a URL: "${value.slice(0, 100)}"`);
    }
  } else if (Array.isArray(value)) value.forEach((v, k) => assertPlainText(rel, v, `${trail}[${k}]`));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) assertPlainText(rel, v, trail ? `${trail}.${k}` : k);
}

/** Applies the CLAIM_EDITS of one content file to its (top-level, string) fields. Fails when a `find` is not found exactly once. */
function applyClaimEdits(rel, collection, slug, data) {
  for (const edit of CLAIM_EDITS) {
    if (edit.collection !== collection || edit.slug !== slug) continue;
    const value = data[edit.field];
    if (typeof value !== 'string') throw new ImportError(rel, `CLAIM_EDITS: field "${edit.field}" is not a text field`);
    const hits = value.split(edit.find).length - 1;
    if (hits !== 1) throw new ImportError(rel, `CLAIM_EDITS: the text to edit was found ${hits} time(s) in "${edit.field}" (expected exactly once): "${edit.find}"`);
    data[edit.field] = value
      .replace(edit.find, edit.replace)
      .split('\n\n')
      .map((p) => normaliseSpaces(p))
      .filter(Boolean)
      .join('\n\n');
    if (!data[edit.field]) throw new ImportError(rel, `CLAIM_EDITS: field "${edit.field}" would be empty after the edit`);
    note(`${slug}: ${edit.field} edited (${edit.why})`);
  }
}

function requireKeys(rel, data, keys) {
  for (const k of keys) if (data[k] === undefined) throw new ImportError(rel, `metadata field "${k}" is missing in the content file`);
}

// ================================================================================================
// Chemistries
// ================================================================================================

/**
 * Product URL -> product name, from the "Products" table of the chemistries hub page.
 * Why: on a chemistry page each variant is captured as ONE link whose text is "<name> <description>"
 * with nothing between the two parts. The hub page lists the same product URLs with the name alone,
 * which gives the exact place to split. No wording comes from the hub page.
 */
function readProductNames() {
  const { rel, lines } = readAuditLines('chemistries');
  const names = new Map();
  for (const l of lines) {
    const m = RE_PRODUCT_ROW.exec(l.text);
    if (!m || !m[2].startsWith(`${SITE_URL}/products/`)) continue;
    if (m[2] !== m[3]) throw new ImportError(rel, `line ${l.n}: product row with two different URLs`);
    const name = normaliseSpaces(m[1]);
    if (names.has(m[2]) && names.get(m[2]) !== name) throw new ImportError(rel, `line ${l.n}: URL ${m[2]} is listed with two names`);
    names.set(m[2], name);
  }
  if (!names.size) throw new ImportError(rel, 'no product rows found in the hub page');
  return names;
}

/**
 * Parses one chemistry page. Structure (every audit chemistry page follows it):
 *   # H1 / ### subtitle / intro paragraph(s) / "Get a Quote >"
 *   ## Key Benefits of Our X     ->  (NN / ### title / text) repeated
 *   ## Our X Variants            ->  one line of "### [name description](product url)" items
 *   ## Applications Across Industries -> "![..](..) [Market](…/industry/<slug>/)" lines
 *   ### <cta sentence> / "Enquire Now >"
 *   ## Why Choose Our X?         ->  one paragraph per bullet
 *   [## Related Blog …]          ->  skipped
 *   ## FAQs of X                 ->  (#### question / answer) repeated
 *   ["[Download Brochure >]()"]  ->  skipped
 * `linked: false` is the rendered-DOM capture (chemistries__polysorbates): variants and markets are
 * plain text without links, so the variants come back as one unsplit string (`variantsText`).
 */
function parseChemistryPage(folder, { linked, productNames }) {
  const { rel, lines } = readAuditLines(folder);
  const c = cursor(rel, lines);
  const page = { rel, benefits: [], variants: [], variantsText: '', marketLinks: [], whyChoose: [], faqs: [], cta: '' };

  page.h1 = plain(c.expect(/^# (\S.*)$/, 'the "# H1" heading')[1]);
  page.subtitle = plain(c.expect(/^### (\S.*)$/, 'the "### subtitle" line under the H1')[1]);

  const intro = [];
  while (!c.done() && !c.is(RE_HEADING) && c.text() !== 'Get a Quote >') intro.push(plain(c.next().text));
  c.expect(/^Get a Quote >$/, 'the "Get a Quote >" button after the introduction');
  if (!intro.length) c.fail('no introduction paragraph between the subtitle and "Get a Quote >"');
  page.intro = intro.join('\n\n');

  page.benefitsTitle = plain(c.expect(/^## (Key Benefits of \S.*)$/, 'the "## Key Benefits of …" heading')[1]);
  while (c.is(/^\d{1,2}$/) || c.is(/^### /)) {
    c.accept(/^\d{1,2}$/);
    const title = plain(c.expect(/^### (\S.*)$/, 'a "### benefit title"')[1]);
    const text = [];
    while (!c.done() && !c.is(RE_HEADING) && !c.is(/^\d{1,2}$/)) text.push(plain(c.next().text));
    if (!text.length) c.fail(`benefit "${title}" has no text`);
    page.benefits.push({ title, text: text.join('\n\n') });
  }
  if (!page.benefits.length) c.fail('no benefits under the "Key Benefits" heading');

  page.variantsTitle = plain(c.expect(/^## (Our \S.* Variants)$/, 'the "## Our … Variants" heading')[1]);
  const variantLines = [];
  while (!c.done() && !c.is(/^## /)) variantLines.push(c.next());
  if (!variantLines.length) c.fail('no variants under the "Variants" heading');
  const variantsRaw = variantLines.map((l) => l.text).join(' ');
  if (linked) {
    const re = /### \[([^\]]*)\]\(([^)\s]*)\)/g;
    let rest = variantsRaw;
    for (const m of variantsRaw.matchAll(re)) {
      rest = rest.replace(m[0], '');
      const text = normaliseSpaces(m[1]);
      const name = productNames.get(m[2]);
      if (!name) c.fail(`variant link ${m[2]} is not in the product table of ${auditRel('chemistries')}, so its name cannot be separated from its description`, variantLines[0]);
      if (text !== name && !text.startsWith(`${name} `)) c.fail(`variant text "${text.slice(0, 80)}" does not start with the product name "${name}"`, variantLines[0]);
      page.variants.push({ name: plain(name), description: plain(text.slice(name.length)), url: m[2] });
    }
    if (rest.trim()) c.fail(`text outside the "### [variant](url)" items: "${rest.trim().slice(0, 100)}"`, variantLines[0]);
    if (!page.variants.length) c.fail('no "### [variant](url)" item found', variantLines[0]);
  } else {
    if (/\]\(/.test(variantsRaw)) c.fail('unlinked variants expected, but a link was found', variantLines[0]);
    page.variantsText = variantsRaw;
  }

  c.expect(/^## Applications Across Industries$/, 'the "## Applications Across Industries" heading');
  const marketRe = linked
    ? new RegExp(`^!\\[([^\\]]*)\\]\\(\\S+\\) \\[([^\\]]+)\\]\\(${SITE_URL.replace(/[.]/g, '\\.')}/industry/([a-z0-9-]+)/(?:([a-z0-9-]+)/)?\\)$`)
    : /^!\[([^\]]*)\]\(\S+\) (\S.*)$/;
  page.applicationLinks = [];
  while (!c.done() && !c.is(RE_HEADING)) {
    const at = c.peek();
    const m = c.expect(marketRe, 'a market line "![name](image) [name](…/industry/<slug>/)"');
    if (linked) {
      if (!MARKET_SLUGS.includes(m[3])) c.fail(`unknown market slug "${m[3]}"`, at);
      if (m[4]) {
        // SPECIAL CASE (3 pages: alkyl-phenol-ethoxylated, ethoxylated-amine, phenol-ethoxylate): the
        // block links to an application sub-page ("Lubricants" -> /industry/textile/lubricants/)
        // instead of a market. It is read as its parent market. This only feeds the comparison notes:
        // the `markets` field itself always comes from the content file (plan/08 §2.3).
        if (!MARKET_SECTIONS[m[3]].some(([, folder]) => folder === m[4])) c.fail(`link to unknown application "${m[3]}/${m[4]}"`, at);
        page.applicationLinks.push(`${plain(m[2])} -> ${m[3]}/${m[4]}`);
      }
      if (!page.marketLinks.includes(m[3])) page.marketLinks.push(m[3]);
    }
  }

  const cta = c.accept(/^### (\S.*)$/);
  if (cta) page.cta = plain(cta[1]);
  c.expect(/^Enquire Now >$/, 'the "Enquire Now >" button');

  page.whyChooseTitle = plain(c.expect(/^## (Why Choose \S.*)$/, 'the "## Why Choose …" heading')[1]);
  while (!c.done() && !c.is(RE_HEADING)) page.whyChoose.push(plain(c.next().text));
  if (!page.whyChoose.length) c.fail('no bullets under the "Why Choose" heading');

  page.relatedPosts = skipRelatedBlog(c);

  c.expect(/^## FAQs of \S.*$/, 'the "## FAQs of …" heading');
  page.emptyFaqHeadings = 0;
  let h;
  while ((h = c.accept(/^####(?:\s+(.*))?$/))) {
    const q = plain(h[1] || '');
    const a = [];
    while (!c.done() && !c.is(RE_HEADING) && c.text() !== '[Download Brochure >]()') a.push(plain(c.next().text));
    if (!q && !a.length) {
      // SPECIAL CASE (chemistry__resin): the page ends with an empty "####" heading (no question, no
      // answer). It is not a FAQ; it is skipped and reported. Any other page with one fails.
      if (folder !== 'chemistry__resin' || !c.done()) c.fail('empty "####" FAQ heading', lines[lines.length - 1]);
      page.emptyFaqHeadings++;
      continue;
    }
    if (!q) c.fail('FAQ answer without a question');
    if (!a.length) c.fail(`FAQ "${q}" has no answer`);
    page.faqs.push({ q, a: a.join('\n\n') });
  }
  if (!page.faqs.length) c.fail('no FAQ under the "FAQs" heading');
  c.accept(/^\[Download Brochure >\]\(\)$/);
  if (!c.done()) c.fail('unexpected content after the FAQs');
  return page;
}

function buildChemistry(slug, productNames) {
  const current = readContentFile('chemistries', slug);
  const meta = current.data;
  requireKeys(current.rel, meta, ['slug', 'title', 'family', 'symbol', 'number', 'subtitle', 'markets', 'seo', 'source']);
  const page = parseChemistryPage(`chemistry__${slug}`, { linked: true, productNames });

  const variants = page.variants.map(({ name, description }) => ({ name, description }));
  const faqs = page.faqs.map((f) => ({ ...f }));
  const mergedFrom = [];
  const report = { merged: [] };

  for (const folder of MERGES[slug] || []) {
    const other = parseChemistryPage(folder, { linked: false, productNames });
    mergedFrom.push(other.rel);
    // FAQs: add those whose question is not already present.
    for (const f of other.faqs) {
      const same = faqs.find((x) => dedupeKey(x.q) === dedupeKey(f.q));
      if (!same) {
        faqs.push({ ...f });
        report.merged.push(`FAQ added from ${folder}: "${f.q}"`);
      } else if (dedupeKey(same.a) !== dedupeKey(f.a)) {
        note(`${slug}: FAQ "${f.q}" has a different answer in ${folder}; the answer of the main page is kept`);
      }
    }
    // Variants: the merged page is a rendered-DOM capture, so its variants are one run of text without
    // separators. Every variant of the main page is removed from that text; what is left would be a
    // variant that only the merged page has. It cannot be split into name + description without
    // guessing, so the import stops if anything is left.
    let rest = ` ${dedupeKey(plain(other.variantsText))} `;
    let found = 0;
    for (const v of page.variants) {
      const key = ` ${dedupeKey(`${v.name} ${v.description}`)} `;
      if (rest.includes(key)) {
        rest = rest.replace(key, ' ');
        found++;
      }
    }
    if (rest.trim()) {
      throw new ImportError(other.rel, `variants not present on chemistry__${slug} and not separable into name + description: "${rest.trim().slice(0, 160)}"`);
    }
    report.merged.push(`${folder}: ${found} variant(s) and ${other.faqs.length} FAQ(s) read; ${found} variant(s) already present, ${variants.length - found} only on the main page`);
  }

  const source = unique([...(Array.isArray(meta.source) ? meta.source : [meta.source]), ...mergedFrom]);
  const data = {
    slug: meta.slug,
    title: meta.title,
    family: meta.family,
    symbol: meta.symbol,
    number: meta.number,
    subtitle: meta.subtitle,
    intro: page.intro,
    benefitsTitle: page.benefitsTitle,
    benefits: page.benefits,
    variantsTitle: page.variantsTitle,
    variants,
    markets: meta.markets,
    whyChooseTitle: page.whyChooseTitle,
    whyChoose: page.whyChoose,
    faqs,
    cta: page.cta,
    mergedFrom,
    seo: meta.seo,
    source,
    placeholders: meta.placeholders ?? [],
  };
  applyClaimEdits(current.rel, 'chemistries', slug, data);
  assertPlainText(current.rel, { ...data, seo: undefined, source: undefined, mergedFrom: undefined });

  if (plain(String(meta.subtitle)) !== page.subtitle) note(`${slug}: subtitle in the content file ("${meta.subtitle}") differs from the audit ("${page.subtitle}"); the content file is kept`);
  if (page.applicationLinks.length) note(`${slug}: "Applications Across Industries" links to an application sub-page (${page.applicationLinks.join(', ')}); counted as its parent market`);
  if (page.emptyFaqHeadings) note(`${slug}: ${page.emptyFaqHeadings} empty "####" FAQ heading skipped (no question, no answer)`);
  const auditMarkets = [...page.marketLinks].sort();
  const fileMarkets = [...(meta.markets || [])].sort();
  if (auditMarkets.join() !== fileMarkets.join()) note(`${slug}: markets in the content file [${fileMarkets}] differ from the audit links [${auditMarkets}]; the content file is kept`);
  for (const line of report.merged) note(`${slug}: ${line}`);
  return { current, data };
}

function importChemistries() {
  const slugs = listSlugs('chemistries');
  for (const slug of Object.keys(CHEMISTRY_PLAN)) if (!slugs.includes(slug)) throw new ImportError(`content/chemistries/${slug}.mdx`, 'content file expected by plan/08 §2.3 not found');
  const productNames = readProductNames();
  const built = slugs.map((slug) => {
    if (!CHEMISTRY_PLAN[slug]) throw new ImportError(`content/chemistries/${slug}.mdx`, 'slug is not in the plan table (plan/08 §2.3)');
    return buildChemistry(slug, productNames);
  });
  for (const { current, data } of built) writeContentFile(current.file, data, current.body);
  for (const { data } of built) {
    console.log(
      `  ${data.slug.padEnd(34)} intro ${String(data.intro.split('\n\n').length)}p  benefits ${String(data.benefits.length).padStart(2)}  variants ${String(data.variants.length).padStart(2)}  whyChoose ${String(data.whyChoose.length).padStart(2)}  faqs ${data.faqs.length}  cta ${data.cta ? 'yes' : 'no'}${data.mergedFrom.length ? '  merged' : ''}`,
    );
  }
  return built.length;
}

// ================================================================================================
// Markets
// ================================================================================================

/**
 * The application sub-pages repeat one sentence pattern. plan/08 §3: the first occurrence per market is
 * kept in full, later ones are shortened to their first sentence. Anything that does not match this
 * exact pattern is kept in full.
 */
const BOILERPLATE =
  /^(Matangi Industries is a (.+) manufacturer and global supplier based in India\.) We specialize in offering high-quality solutions for the (.+) industry\. With our extensive expertise and state-of-the-art manufacturing facilities, we are dedicated to meeting the diverse needs of \3\. Explore our wide range of \2 products and discover the difference with Matangi Industries, your reliable \3 partner\.$/;

/** Application sub-page: # H1 / intro / "**H1** | **View**" table / [Related Blog]. */
function parseApplicationPage(folder) {
  const { rel, lines } = readAuditLines(folder);
  const c = cursor(rel, lines);
  const h1Raw = normaliseSpaces(c.expect(/^# (\S.*)$/, 'the "# H1" heading')[1]);
  const intro = [];
  while (!c.done() && !c.is(RE_HEADING) && !c.is(/^\*\*/) && !c.is(/^\[/) && !c.is(/^!\[/)) intro.push(plain(c.next().text));
  if (!intro.length) c.fail('no introduction paragraph under the H1');
  let rows = [];
  const head = c.accept(/^\*\*(.+)\*\* \| \*\*View\*\*$/);
  if (head) {
    if (normaliseSpaces(head[1]) !== h1Raw) c.fail(`product table is headed "${head[1]}", expected the H1 "${h1Raw}"`, undefined);
    c.expect(RE_TABLE_RULE, 'the table rule "---|---"');
    rows = readProductRows(c);
  }
  const relatedPosts = skipRelatedBlog(c);
  if (!c.done()) c.fail('unexpected content after the product table');
  return { rel, title: plain(h1Raw), intro: intro.join('\n\n'), products: unique(rows.map((r) => r.name)), rowCount: rows.length, relatedPosts };
}

/** One formulation table of the agrochemicals page ("### Agro emulsifiers for XX(…) formulations"). */
function parseFormulationTable(c, title) {
  const m = /^Agro emulsifiers for (EC|SL|SC|EW|SP & GR|WDG|WP|CS)\s*\(.+\) formulations$/.exec(title);
  if (!m) c.fail(`formulation table heading "${title}" does not name one of EC, SL, SC, EW, SP & GR, WDG, WP, CS`, undefined);
  const cells = (l) => l.text.split('|').map((x) => plain(x));
  const head = cells(c.next());
  c.expect(RE_TABLE_RULE, 'the table rule "---|---|---"');
  // The old page has a two-row header: the last header cell "Recommended" spans the cell(s) of the
  // second row ("Ratio | Dosage" or "Dosage"). Flattened as in plan/08 §1.2: the spanning cell is
  // joined with the first sub-cell ("Recommended ratio" / "Recommended dosage"), further sub-cells
  // stay as they are ("Dosage").
  if (head[head.length - 1] !== 'Recommended') c.fail(`last header cell is "${head[head.length - 1]}", expected "Recommended"`, undefined);
  if (c.done() || c.is(RE_HEADING)) c.fail('formulation table without a second header row');
  const sub = cells(c.next());
  if (sub.some((x) => !/^(Ratio|Dosage)$/.test(x))) c.fail(`second header row is "${sub.join(' | ')}", expected "Ratio | Dosage" or "Dosage"`, undefined);
  const columns = [...head.slice(0, -1), `Recommended ${sub[0].toLowerCase()}`, ...sub.slice(1)];
  const rows = [];
  while (!c.done() && !c.is(RE_HEADING) && !c.is(/^!\[/)) {
    const l = c.next();
    const row = cells(l);
    if (row.length !== columns.length) c.fail(`table row has ${row.length} cells, the table has ${columns.length} columns`, l);
    rows.push(row);
  }
  if (!rows.length) c.fail(`formulation table "${title}" has no rows`);
  return { id: FORMULATION_IDS[m[1]], title: plain(title), columns, rows };
}

/**
 * Market page: # H1 / intro / "Download … Brochure" / image / product table of the whole market /
 * one "### [Application](url)" + table per application / (agrochemicals: formulation tables) /
 * [Related Blog].
 */
function parseMarketPage(market) {
  const folder = `industry__${market}`;
  const { rel, lines } = readAuditLines(folder);
  const c = cursor(rel, lines);
  const page = { rel, sections: new Map(), formulationTables: [], allProducts: [] };
  page.h1 = plain(c.expect(/^# (\S.*)$/, 'the "# H1" heading')[1]);
  const intro = [];
  while (!c.done() && !c.is(RE_HEADING) && !c.is(/^Download .+ Brochure$/) && !c.is(/^\*\*/) && !c.is(/^!\[/)) intro.push(plain(c.next().text));
  if (!intro.length) c.fail('no introduction paragraph under the H1');
  page.intro = intro.join('\n\n');
  c.expect(/^Download .+ Brochure$/, 'the "Download … Brochure" line after the introduction');
  c.accept(/^!\[\]\(\S+\)$/);

  // Product table of the whole market. In the capture its first row sits on the header line.
  const first = c.expect(/^\*\*(.+?)\*\* \| \*\*View\*\* \| \[(.*)\]\((\S+)\)\|\s*\[View\]\((\S+)\)$/, 'the market product table header');
  if (first[3] !== first[4]) c.fail('product row with two different URLs', undefined);
  c.expect(RE_TABLE_RULE, 'the table rule "---|---"');
  page.allProducts = [{ name: plain(first[2]), url: first[3] }, ...readProductRows(c)];

  const base = `${SITE_URL}/industry/${market}/`;
  while (c.is(/^### /)) {
    const h = c.next();
    const linkedHeading = /^### \[(.+)\]\((\S+)\)$/.exec(h.text);
    if (!linkedHeading) {
      if (market !== 'agrochemicals') c.fail('heading without a link (only the agrochemicals page has formulation tables)', h);
      page.formulationTables.push(parseFormulationTable(c, normaliseSpaces(h.text.replace(/^###\s+/, ''))));
      continue;
    }
    const [, title, url] = linkedHeading;
    if (!url.startsWith(base) || !/^[a-z0-9-]+\/$/.test(url.slice(base.length))) c.fail(`application heading links outside ${base}<application>/`, h);
    const suffix = url.slice(base.length, -1);
    const tableHead = c.accept(/^\[\*\*(.+)\*\*\]\((\S+)\) \| \[\*\*View\*\*\]\((\S+)\)$/);
    if (!tableHead) {
      // SPECIAL CASE (industry__agrochemicals): seven menu headings "Emulsifiers For EC/SL/SC/EW/WP/
      // SP & GR/WDG" link to /emulsifiers-for-<type>-formulation/ pages that were not captured and
      // have no table here. They are not applications (plan/04 §4: redirect to #formulation-guide).
      if (market === 'agrochemicals' && /^emulsifiers-for-[a-z-]+-formulation$/.test(suffix)) continue;
      c.fail(`application heading "${title}" is not followed by its product table`, h);
    }
    if (tableHead[2] !== url) c.fail(`product table under "${title}" links to another page`, undefined);
    c.expect(RE_TABLE_RULE, 'the table rule "---|---"');
    if (page.sections.has(suffix)) c.fail(`application "${suffix}" appears twice`, h);
    page.sections.set(suffix, { title: plain(title), products: unique(readProductRows(c).map((r) => r.name)) });
  }
  page.relatedPosts = skipRelatedBlog(c);
  if (!c.done()) c.fail('unexpected content after the application sections');
  return page;
}

const sameTable = (a, b) => JSON.stringify([a.title, a.columns, a.rows]) === JSON.stringify([b.title, b.columns, b.rows]);

/** Duplicate tables: an identical repeat is dropped; a different one is kept as "<id>-2" with a note. */
function dedupeFormulationTables(market, tables) {
  const out = [];
  for (const t of tables) {
    const earlier = out.filter((x) => x.id === t.id || x.id.startsWith(`${t.id}-`));
    if (!earlier.length) {
      out.push({ ...t });
      continue;
    }
    if (earlier.some((x) => sameTable(x, t))) {
      note(`${market}: formulation table "${t.title}" appears twice with identical content in the audit; the repeat is dropped`);
      continue;
    }
    const text = 'The source page shows this table twice with different values. Both versions are kept as published until the owner confirms which one is correct.';
    earlier[0].note = text;
    out.push({ ...t, id: `${t.id}-${earlier.length + 1}`, note: text });
    note(`${market}: formulation table "${t.title}" appears twice with DIFFERENT content in the audit; both are kept (ids "${t.id}" and "${t.id}-${earlier.length + 1}")`);
  }
  return out;
}

function buildMarket(market) {
  const current = readContentFile('markets', market);
  const meta = current.data;
  requireKeys(current.rel, meta, ['slug', 'title', 'symbol', 'number', 'hue', 'oneLiner', 'seo', 'source']);
  const page = parseMarketPage(market);
  const plan = MARKET_SECTIONS[market];
  const read = [page.rel];
  const applications = [];
  let boilerplateSeen = false;

  for (const [id, folder] of plan) {
    const app = parseApplicationPage(`industry__${market}__${folder}`);
    read.push(app.rel);
    const onMarketPage = page.sections.get(folder);
    if (!onMarketPage) throw new ImportError(page.rel, `no "### [..](…/industry/${market}/${folder}/)" section for application "${folder}"`);
    let products = app.products;
    if (!products.length) {
      products = onMarketPage.products;
      note(`${market}#${id}: the sub-page lists no product; FALLBACK to the ${products.length} product name(s) under that heading on the market page`);
    } else if (products.join('|') !== onMarketPage.products.join('|')) {
      note(`${market}#${id}: product list of the sub-page (${products.length}) differs from the list under that heading on the market page (${onMarketPage.products.length}); the sub-page list is used`);
    }
    if (app.rowCount > app.products.length) note(`${market}#${id}: ${app.rowCount - app.products.length} repeated product name(s) removed (${app.rowCount} rows -> ${app.products.length} names)`);
    if (!products.length) throw new ImportError(app.rel, 'no product name on the sub-page and none under its heading on the market page');

    let intro = app.intro;
    const boiler = BOILERPLATE.exec(intro);
    if (boiler) {
      if (boilerplateSeen) intro = boiler[1];
      boilerplateSeen = true;
    } else {
      note(`${market}#${id}: intro does not match the boilerplate pattern; kept in full`);
    }
    applications.push({ id, aliasIds: aliasIdsFor(id, folder), title: app.title, intro, products });
  }
  const unplanned = [...page.sections.keys()].filter((s) => !plan.some(([, folder]) => folder === s));
  if (unplanned.length) throw new ImportError(page.rel, `application section(s) not in the plan: ${unplanned.join(', ')}`);

  const listed = new Set(applications.flatMap((a) => a.products));
  // otherProducts: names of the market-level table that no application of this market lists, in audit
  // order, de-duplicated. Includes the products filed directly under a market (e.g. Matcrop DP 173,
  // Matfab EP 191), which the audit assigns to no application.
  const otherProducts = unique(page.allProducts.map((p) => p.name)).filter((n) => !listed.has(n));

  const formulationTables = dedupeFormulationTables(market, page.formulationTables);
  if (market === 'agrochemicals') {
    const missing = REQUIRED_FORMULATION_IDS.filter((id) => !formulationTables.some((t) => t.id === id));
    if (missing.length) throw new ImportError(page.rel, `formulation table(s) missing: ${missing.join(', ')}`);
  }

  const data = {
    slug: meta.slug,
    title: meta.title,
    symbol: meta.symbol,
    number: meta.number,
    hue: meta.hue,
    oneLiner: meta.oneLiner,
    intro: page.intro,
    image: null,
    brochure: null,
    applications,
    otherProducts,
    formulationTables,
    // formulationIntro: the audit has no introduction sentence for the tables, so the key is not written.
    seo: meta.seo,
    source: unique([...(Array.isArray(meta.source) ? meta.source : [meta.source]), ...read]),
    placeholders: meta.placeholders ?? [],
  };
  applyClaimEdits(current.rel, 'markets', market, data);
  assertPlainText(current.rel, { ...data, seo: undefined, source: undefined });
  if (plain(String(meta.title)) !== page.h1) note(`${market}: title in the content file ("${meta.title}") differs from the audit H1 ("${page.h1}"); the content file is kept`);
  return { current, data };
}

function importMarkets() {
  const slugs = listSlugs('markets');
  for (const m of MARKET_SLUGS) if (!slugs.includes(m)) throw new ImportError(`content/markets/${m}.mdx`, 'content file not found');
  for (const s of slugs) if (!MARKET_SECTIONS[s]) throw new ImportError(`content/markets/${s}.mdx`, 'slug is not one of the 8 markets of the plan');
  // Every 2-level industry folder must be planned (or be one of the two known product pages).
  const known = new Set(MARKET_SLUGS.flatMap((m) => MARKET_SECTIONS[m].map(([, folder]) => `industry__${m}__${folder}`)));
  // SPECIAL CASE: two product pages are filed directly under a market (plan/08 §3). Not applications.
  const productPages = new Set(['industry__agrochemicals__matcrop-dp-173', 'industry__textile__matfab-ep-191']);
  for (const dir of fs.readdirSync(pagesDir)) {
    // Folders with a third level (industry__<market>__<application>__<product>) are product pages: ignored.
    if (dir.startsWith('industry__') && dir.split('__').length === 3 && !known.has(dir) && !productPages.has(dir)) {
      throw new ImportError(`${AUDIT_PREFIX}${dir}`, 'application folder is not in the plan (plan/08 §3)');
    }
  }
  const built = MARKET_SLUGS.map((m) => buildMarket(m));
  for (const { current, data } of built) writeContentFile(current.file, data, current.body);
  for (const { data } of built) {
    console.log(
      `  ${data.slug.padEnd(24)} intro ${data.intro.split('\n\n').length}p  applications ${String(data.applications.length).padStart(2)}  products ${String(data.applications.reduce((n, a) => n + a.products.length, 0)).padStart(3)}  otherProducts ${String(data.otherProducts.length).padStart(2)}  formulationTables ${data.formulationTables.length}  sources ${data.source.length}`,
    );
  }
  const total = built.reduce((n, b) => n + b.data.applications.length, 0);
  console.log(`  ${total} application sections in total`);
  return built.length;
}

// ================================================================================================
// Verify (works from the content files alone; uses the audit only for extra notes when it exists)
// ================================================================================================

const RE_MARKDOWN_LINK = /!?\[[^\]\n]*\]\([^)\n]*\)/;

function rawProblems(raw) {
  const out = [];
  if (raw.includes(`](${SITE_URL}`)) out.push(`contains "](${SITE_URL}"`);
  if (RE_MARKDOWN_LINK.test(raw)) out.push('contains Markdown link/image syntax');
  return out;
}

function verifyChemistries(strict) {
  const slugs = listSlugs('chemistries');
  const hasAudit = fs.existsSync(pagesDir);
  let productNames = null;
  let failed = 0;
  let deviations = 0;
  for (const slug of unique([...Object.keys(CHEMISTRY_PLAN), ...slugs])) {
    const problems = [];
    const infos = [];
    const plan = CHEMISTRY_PLAN[slug];
    let line = '';
    try {
      if (!plan) throw new ImportError(`content/chemistries/${slug}.mdx`, 'slug is not in the plan table (plan/08 §2.3)');
      const { raw, data } = readContentFile('chemistries', slug);
      const [planMarkets, planVariants, planFaqs] = plan;
      const count = (field, actual, expected) => {
        const dev = ACCEPTED_DEVIATIONS[slug]?.[field];
        if (actual === expected) return;
        if (dev && dev.actual === actual) {
          deviations++;
          infos.push(`DEVIATION ${field} ${actual} vs plan ${expected}: ${dev.reason}`);
          if (strict) problems.push(`${field}: ${actual}, plan says ${expected} (accepted deviation, fails under --strict)`);
        } else problems.push(`${field}: ${actual}, plan says ${expected}`);
      };
      const variants = Array.isArray(data.variants) ? data.variants : [];
      const faqs = Array.isArray(data.faqs) ? data.faqs : [];
      const benefits = Array.isArray(data.benefits) ? data.benefits : [];
      const markets = Array.isArray(data.markets) ? data.markets : [];
      count('variants', variants.length, planVariants);
      count('faqs', faqs.length, planFaqs);
      if ([...markets].sort().join() !== [...planMarkets].sort().join()) problems.push(`markets [${markets}] differ from the plan [${planMarkets}]`);
      else if (markets.join() !== planMarkets.join()) infos.push('markets are in a different order than the plan table');
      if (typeof data.intro !== 'string' || !data.intro.trim() || data.intro.startsWith('PLACEHOLDER')) problems.push('intro is empty or still a placeholder');
      if (!benefits.length) problems.push('benefits is empty');
      for (const folder of MERGES[slug] || []) {
        if (!Array.isArray(data.mergedFrom) || !data.mergedFrom.includes(auditRel(folder))) problems.push(`mergedFrom does not list ${auditRel(folder)}`);
      }
      problems.push(...rawProblems(raw));
      if (hasAudit) {
        productNames ??= readProductNames();
        const page = parseChemistryPage(`chemistry__${slug}`, { linked: true, productNames });
        const auditMarkets = [...page.marketLinks].sort();
        if (auditMarkets.join() !== [...markets].sort().join()) infos.push(`audit "Applications Across Industries" links [${auditMarkets}] differ from markets [${[...markets].sort()}]`);
      }
      line = `variants ${variants.length}/${planVariants}  faqs ${faqs.length}/${planFaqs}  markets ${markets.length}/${planMarkets.length}  benefits ${benefits.length}${data.mergedFrom?.length ? '  mergedFrom set' : ''}`;
    } catch (e) {
      if (!(e instanceof ImportError)) throw e;
      problems.push(e.message);
    }
    if (problems.length) failed++;
    console.log(`  ${problems.length ? 'FAIL' : 'ok  '} ${slug.padEnd(34)} ${line}`);
    for (const p of problems) console.log(`         - ${p}`);
    for (const p of infos) console.log(`         · ${p}`);
  }
  console.log(`verify chemistries: ${Object.keys(CHEMISTRY_PLAN).length - failed}/${Object.keys(CHEMISTRY_PLAN).length} slugs pass${deviations ? `, ${deviations} accepted deviation(s) from the plan table (see ACCEPTED_DEVIATIONS)` : ''}${hasAudit ? '' : ' (audit folder not present: checked from the content files alone)'}`);
  return failed === 0;
}

function verifyMarkets() {
  let failed = 0;
  let sections = 0;
  for (const market of MARKET_SLUGS) {
    const problems = [];
    let line = '';
    try {
      const { raw, data } = readContentFile('markets', market);
      const apps = Array.isArray(data.applications) ? data.applications : [];
      const tables = Array.isArray(data.formulationTables) ? data.formulationTables : [];
      const want = MARKET_SECTIONS[market].map(([id, folder]) => `${id}[${aliasIdsFor(id, folder)}]`);
      const got = apps.map((a) => `${a.id}[${Array.isArray(a.aliasIds) ? a.aliasIds : []}]`);
      if (want.join(' ') !== got.join(' ')) problems.push(`section ids/alias ids are ${got.join(' ') || '(none)'}; the plan says ${want.join(' ')}`);
      for (const a of apps) {
        if (!Array.isArray(a.products) || a.products.length < 1) problems.push(`section "${a.id}" has no product name`);
        if (!a.title || !a.intro) problems.push(`section "${a.id}" has an empty title or intro`);
      }
      if (typeof data.intro !== 'string' || !data.intro.trim() || data.intro.startsWith('PLACEHOLDER')) problems.push('intro is empty or still a placeholder');
      const others = Array.isArray(data.otherProducts) ? data.otherProducts : [];
      const inApplications = new Set(apps.flatMap((a) => (Array.isArray(a.products) ? a.products : [])));
      const both = others.filter((n) => inApplications.has(n));
      if (both.length) problems.push(`otherProducts also listed in an application of this market: ${both.join('; ')}`);
      if (new Set(others).size !== others.length) problems.push('otherProducts has repeated names');
      for (const t of tables) {
        if (!/^(ec|sl|sc|ew|sp-gr|wdg|wp|cs)(-\d+)?$/.test(t.id)) problems.push(`formulation table id "${t.id}" is not one of ${REQUIRED_FORMULATION_IDS.join(', ')}`);
        if (!Array.isArray(t.columns) || !Array.isArray(t.rows) || t.rows.some((r) => !Array.isArray(r) || r.length !== t.columns.length)) problems.push(`formulation table "${t.id}" has a row whose cell count differs from its columns`);
      }
      if (new Set(tables.map((t) => t.id)).size !== tables.length) problems.push('formulation table ids are not unique');
      if (market === 'agrochemicals') {
        const missing = REQUIRED_FORMULATION_IDS.filter((id) => !tables.some((t) => t.id === id));
        if (missing.length) problems.push(`formulationTables missing for: ${missing.join(', ')}`);
      } else if (tables.length) problems.push('formulationTables must be empty outside agrochemicals');
      problems.push(...rawProblems(raw));
      sections += apps.length;
      line = `sections ${apps.length}/${MARKET_SECTIONS[market].length}  products ${apps.reduce((n, a) => n + (a.products?.length || 0), 0)}  otherProducts ${others.length}  formulationTables ${tables.length}${tables.length ? ` [${tables.map((t) => t.id).join(', ')}]` : ''}`;
    } catch (e) {
      if (!(e instanceof ImportError)) throw e;
      problems.push(e.message);
    }
    if (problems.length) failed++;
    console.log(`  ${problems.length ? 'FAIL' : 'ok  '} ${market.padEnd(24)} ${line}`);
    for (const p of problems) console.log(`         - ${p}`);
  }
  const planned = MARKET_SLUGS.reduce((n, m) => n + MARKET_SECTIONS[m].length, 0);
  if (sections !== planned) {
    console.log(`  FAIL ${sections} sections in total, the plan says ${planned}`);
    failed++;
  }
  console.log(`verify markets: ${MARKET_SLUGS.length - Math.min(failed, MARKET_SLUGS.length)}/${MARKET_SLUGS.length} markets pass, ${sections}/${planned} sections`);
  return failed === 0;
}

// ================================================================================================
// CLI
// ================================================================================================

function usage() {
  console.error('Usage: node scripts/import-audit-content.mjs --collection <chemistries|markets>');
  console.error('       node scripts/import-audit-content.mjs --verify <chemistries|markets> [--strict]');
  process.exit(1);
}

function printNotes() {
  if (notes.length) {
    console.log('notes:');
    for (const n of notes) console.log(`  - ${n}`);
  }
  if (typoCounts.size) console.log(`typo fixes applied: ${[...typoCounts].map(([from, n]) => `"${from}" ×${n}`).join(', ')}`);
}

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const collection = option('--collection');
const verify = option('--verify');
if ((collection === undefined) === (verify === undefined)) usage();
const target = collection ?? verify;
if (target !== 'chemistries' && target !== 'markets') usage();

try {
  if (verify) {
    const ok = verify === 'chemistries' ? verifyChemistries(args.includes('--strict')) : verifyMarkets();
    process.exit(ok ? 0 : 1);
  }
  if (!fs.existsSync(pagesDir)) {
    console.error(`import-audit-content: audit folder not found: ${pagesDir}`);
    console.error('  The import needs the scraped audit (../audit/02_pages). The content files were left untouched.');
    console.error('  On a machine without the audit, use --verify, which works from the content files alone.');
    process.exit(1);
  }
  console.log(`import ${collection}:`);
  const written = collection === 'chemistries' ? importChemistries() : importMarkets();
  printNotes();
  console.log(`import ${collection}: ${written} file(s) written to content/${collection}/`);
} catch (e) {
  if (!(e instanceof ImportError)) throw e;
  console.error('import-audit-content: FAILED (no file was written)');
  console.error(`  ${e.file}: ${e.reason}`);
  process.exit(1);
}
