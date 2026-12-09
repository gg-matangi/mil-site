// Guard for unconfirmed company claims (owner decision D-06, task M4-05): the production HTML must
// not contain any of the contradictory figures or unsupported superlatives from the old site.
// Run after `SHOW_PLACEHOLDERS=false npm run build`. Scans every prerendered page and RSC payload.
import fs from 'node:fs';
import path from 'node:path';
import { appDir, listBuiltHtml } from './lib/built-html.mjs';

const FORBIDDEN = ['75,000', '69000', '69,000', '16,800', '430+', '250+', 'Private Limited', 'leading specialty chemicals', 'star exporter'];
const files = listBuiltHtml().map((p) => p.file);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const payloads = walk(appDir).filter((f) => f.endsWith('.rsc'));
const hits = [];
for (const file of [...files, ...payloads]) {
  const text = fs.readFileSync(file, 'utf8');
  for (const term of FORBIDDEN) if (text.includes(term)) hits.push(`${path.relative(appDir, file)}: "${term}"`);
}
console.log(`check-forbidden-claims: ${files.length} pages and ${payloads.length} payload files scanned for ${FORBIDDEN.length} terms`);
if (hits.length) {
  for (const h of hits) console.error(`  FAIL ${h}`);
  process.exit(1);
}
console.log('check-forbidden-claims: OK (none found)');
