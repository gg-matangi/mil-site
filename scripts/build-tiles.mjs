// Generates content/boards/tiles.json from the market and chemistry content files, so tile text has
// one source of truth (plan/07 §B3, task M4-07): 8 market + 28 chemistry + 8 family + 2 service tiles.
// Run after editing a market/chemistry title, symbol, number, hue, one-liner or subtitle:
//   node scripts/build-tiles.mjs
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import {
  chemistrySchema,
  FAMILY_HUES,
  FAMILY_NAMES,
  FAMILY_SLUGS,
  marketSchema,
  splitFrontMatter,
} from '../src/lib/content-schemas.ts';

const siteRoot = path.resolve(import.meta.dirname, '..');
const read = (collection, schema) =>
  fs
    .readdirSync(path.join(siteRoot, 'content', collection))
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => schema.parse(parseYaml(splitFrontMatter(fs.readFileSync(path.join(siteRoot, 'content', collection, f), 'utf8')).yaml)))
    .sort((a, b) => a.number - b.number);

const markets = read('markets', marketSchema);
const chemistries = read('chemistries', chemistrySchema);

// Company market icons (audit/03_assets/icons_svg, cleaned by scripts/clean-icons.mjs).
const MARKET_ICONS = {
  agrochemicals: 'agro-chemicals-and-surfactants',
  'personal-and-home-care': 'personal-and-home-care',
  'paints-and-pigments': 'paint-and-pigments',
  textile: 'textile',
  'food-additives': 'food-additives',
  'lube-additives': 'lube-additives',
  'oil-and-gas': 'oil-and-gas',
  'industrial-care': 'industrial-care',
};
// Family symbols are a navigation aid only (families are new in v2, plan/04 §2.3).
const FAMILY_SYMBOLS = {
  alkoxylates: 'Alk',
  'phenolic-ethoxylates': 'Phn',
  'oil-and-polyol-ethoxylates': 'Oil',
  esters: 'Est',
  'polyglycols-and-copolymers': 'Pgl',
  'anionics-and-phosphates': 'Ani',
  preservatives: 'Prs',
  resins: 'Res',
};

const tiles = [
  {
    id: 'service:custom-synthesis',
    kind: 'service',
    href: '/custom-synthesis/',
    symbol: 'Cs',
    number: null,
    title: 'Custom Synthesis',
    // audit/02_pages/home/content.md, "Specialty Chemicals" card (first sentence)
    description: 'Trusted CDMO partner for Global MNCs for Specialty Chemical manufacturing.',
    hue: 'indigo',
    featured: true,
  },
  ...markets.map((m) => ({
    id: `market:${m.slug}`,
    kind: 'market',
    href: `/industry/${m.slug}/`,
    symbol: m.symbol,
    number: m.number,
    title: m.title,
    description: m.oneLiner,
    hue: m.hue,
    featured: false,
    icon: MARKET_ICONS[m.slug],
  })),
  {
    id: 'service:chemistries',
    kind: 'service',
    href: '/chemistries/',
    symbol: 'Ch',
    number: null,
    title: 'Chemistries',
    description: `${chemistries.length} chemistry pages in ${FAMILY_SLUGS.length} families: ethoxylates, esters, polysorbates, EO-PO copolymers and more`,
    hue: 'slate',
    featured: true,
    icon: 'chemistries',
  },
  ...chemistries.map((c) => ({
    id: `chemistry:${c.slug}`,
    kind: 'chemistry',
    href: `/chemistry/${c.slug}/`,
    symbol: c.symbol,
    number: c.number,
    title: c.title,
    description: c.subtitle,
    hue: FAMILY_HUES[c.family],
    featured: false,
    family: c.family,
  })),
  ...FAMILY_SLUGS.map((slug) => ({
    id: `family:${slug}`,
    kind: 'family',
    href: `/chemistries/#${slug}`,
    symbol: FAMILY_SYMBOLS[slug],
    number: null,
    title: FAMILY_NAMES[slug],
    description: chemistries
      .filter((c) => c.family === slug)
      .map((c) => c.title)
      .join(', '),
    hue: FAMILY_HUES[slug],
    featured: false,
    family: slug,
  })),
];

const out = path.join(siteRoot, 'content', 'boards', 'tiles.json');
const json = JSON.stringify({ tiles }, null, 2) + '\n';
fs.mkdirSync(path.dirname(out), { recursive: true });
if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== json) fs.writeFileSync(out, json);
// Options of the enquiry form's "Market or chemistry" select (also the server-side allow-list).
const interests = [
  ...markets.map((m) => ({ value: `market:${m.slug}`, label: m.title, group: 'Markets' })),
  ...chemistries.map((c) => ({ value: `chemistry:${c.slug}`, label: c.title, group: 'Chemistries' })),
];
const interestsFile = path.join(siteRoot, 'src', 'data', 'interests.json');
const interestsJson = JSON.stringify(interests, null, 2) + '\n';
fs.mkdirSync(path.dirname(interestsFile), { recursive: true });
if (!fs.existsSync(interestsFile) || fs.readFileSync(interestsFile, 'utf8') !== interestsJson) fs.writeFileSync(interestsFile, interestsJson);
const count = (k) => tiles.filter((t) => t.kind === k).length;
console.log(`build-tiles: ${count('market')} market + ${count('chemistry')} chemistry + ${count('family')} family + ${count('service')} service tiles -> content/boards/tiles.json`);
