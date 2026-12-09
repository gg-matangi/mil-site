// Lists every PLACEHOLDER (content the owner still has to supply) with where it is used and what
// the site shows meanwhile. Writes reports/placeholders.md. The register is plan/08 §7 (18 items).
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { splitFrontMatter } from '../src/lib/content-schemas.ts';

const siteRoot = path.resolve(import.meta.dirname, '..');
const REGISTER = [
  ['PH-01', 'Official company facts: legal name (LLP or Private Limited), founding year, installed capacity, product count, employees, number of plants, countries', 'Shown: founded 1993 and the three unit addresses. Hidden: capacity, product count, employees, countries, legal suffix'],
  ['PH-02', 'Character: final name and the commissioned character.glb (see CHARACTER_HANDOFF.md)', 'Working name "Tensio" is not shown; caption says "Animated guide"; in-house placeholder model'],
  ['PH-03', 'Reconcile the two equipment lists (Custom Synthesis vs Capability) and say which unit each belongs to', 'Both tables shown as published with the note "Equipment across our units"; no totals'],
  ['PH-04', 'Which certificates and memberships are current, with issuer and validity (ISO 9001 dates, ISO 27001, EFfCI GMP, RSPO SCC, EcoVadis, Sedex, TfS, REACH, GPTW, UN Global Compact)', 'Published: ISO 9001, ISO 14001 & 45001 (2024–2027), Halal (2023–2026), Kosher (2025–2027) only'],
  ['PH-05', 'Original-resolution photos (plant, effluent treatment, team, lab)', 'Low-resolution photos from the old site shown at their native size'],
  ['PH-06', 'Leadership names, roles, photos, short biographies', 'Section hidden on the public site'],
  ['PH-07', 'Dahej Unit-3 start year and description; later expansion', 'Timeline ends at 2011 plus "Unit-3, Dahej" without a year'],
  ['PH-08', 'Confirm https://matangiindustries.hirin.ai/careers is the current openings page', 'Link used as is'],
  ['PH-09', 'Text of the business-model process-flow diagram', 'Image shown with a short text alternative'],
  ['PH-10', 'What happens after an enquiry (who replies, response time)', 'Generic line: "Our team will review your requirement and reply by e-mail."'],
  ['PH-11', 'Business hours and time zone', 'Hidden'],
  ['PH-12', 'Privacy policy and terms text reviewed by a legal adviser (LAUNCH BLOCKER for the privacy policy)', 'Structured headings with factual notes on how the site works; legal sections say "To be completed"'],
  ['PH-13', 'Market brochure PDFs', 'No brochure download'],
  ['PH-14', 'Confirm the name "Card Phenol Ethoxylate" (Cardanol ethoxylate?)', 'Published name kept'],
  ['PH-15', 'WordPress export of the blog (content-import/wordpress-export.xml)', 'One captured article published; other old article addresses forward temporarily to the blog index'],
  ['PH-16', 'Social profile URLs (LinkedIn company page)', 'No social links; schema sameAs empty'],
  ['PH-17', 'Vector logo (SVG/AI) and brand guide', 'PNG logo at 190 px or less; temporary favicons cropped from it'],
  ['PH-18', 'Which numbers accept WhatsApp; e-mail routing for domestic and export enquiries', 'No WhatsApp button; all enquiries to one address'],
];
// Placeholders that live in components rather than in content files.
const IN_CODE = {
  'PH-01': ['src/components/layout/site-footer.tsx (legal name after the copyright line)', 'content/site/company.json (facts with confirmed: false)'],
  'PH-02': ['src/components/three/character-config.ts', 'public/models/character-placeholder.glb'],
  'PH-04': ['content/site/certifications.json (publish: false entries)', 'src/components/blocks/certificate-card.tsx (issuer and validity)'],
  'PH-13': ['src/templates/t04-market.tsx (8 market pages)'],
  'PH-14': ['src/templates/t05-chemistry.tsx (card-phenol-ethoxylate)'],
  'PH-16': ['src/components/layout/site-footer.tsx', 'content/site/company.json (sameAs)'],
  'PH-17': ['scripts/build-og-image.mjs (temporary favicons)', 'src/components/layout/site-header.tsx'],
};

const uses = new Map(REGISTER.map(([id]) => [id, new Set(IN_CODE[id] ?? [])]));
const unknown = [];
const note = (id, where) => (uses.has(id) ? uses.get(id).add(where) : unknown.push(`${id} in ${where}`));
for (const collection of ['pages', 'markets', 'chemistries', 'blog']) {
  const dir = path.join(siteRoot, 'content', collection);
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.mdx')).sort()) {
    const front = parseYaml(splitFrontMatter(fs.readFileSync(path.join(dir, name), 'utf8')).yaml);
    const rel = `content/${collection}/${name}`;
    for (const id of front.placeholders ?? []) note(id, rel);
    for (const [key, section] of Object.entries(front.sections ?? {})) {
      if (section?.placeholder) note(section.placeholder, `${rel} → ${key}`);
      for (const item of section?.items ?? []) if (item?.placeholder) note(item.placeholder, `${rel} → ${key}`);
    }
  }
}

const lines = [
  '# PLACEHOLDERS: what the owner still has to supply',
  '',
  `Generated by \`npm run report:placeholders\` on ${new Date().toISOString().slice(0, 10)}. Register: plan/08 §7 (18 items).`,
  'PLACEHOLDER notes are visible on the site in development and preview (`SHOW_PLACEHOLDERS=true`) and are left out of the production HTML.',
  '',
  '| Id | What to supply | What the site shows until then | Where |',
  '|---|---|---|---|',
];
for (const [id, what, fallback] of REGISTER) {
  const where = [...uses.get(id)];
  lines.push(`| ${id} | ${what} | ${fallback} | ${where.length ? where.map((w) => `\`${w}\``).join('<br>') : '(register only)'} |`);
}
lines.push('', `Total: ${REGISTER.length} placeholders, ${REGISTER.filter(([id]) => uses.get(id).size).length} referenced in content or code.`, '');
fs.mkdirSync(path.join(siteRoot, 'reports'), { recursive: true });
fs.writeFileSync(path.join(siteRoot, 'reports', 'placeholders.md'), lines.join('\n'));
for (const [id, what] of REGISTER) console.log(`${id}  ${String(uses.get(id).size).padStart(2)} use(s)  ${what.slice(0, 90)}`);
if (unknown.length) {
  console.error(`report-placeholders: ids not in the register: ${unknown.join('; ')}`);
  process.exit(1);
}
console.log(`report-placeholders: ${REGISTER.length} placeholders -> reports/placeholders.md`);
