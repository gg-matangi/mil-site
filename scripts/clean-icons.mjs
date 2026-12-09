// Company market icons (audit/03_assets/icons_svg/*.svg, listed as "reuse" in the asset map)
// -> src/assets/icons/markets/<kebab-name>.svg, cleaned for inlining:
//  - rebuilt from an allow-list (only <svg> and <path>, only the viewBox and path data survive), so
//    nothing else from the scraped files (scripts, styles, links, event handlers) can reach the page
//  - fixed fills replaced by currentColor, width/height dropped, aria-hidden added
// Without the audit folder (clone of the repository) the committed icons are just verified.
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from './lib/csv.mjs';

const siteRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(siteRoot, '..');
const rows = parseCsv(fs.readFileSync(path.join(siteRoot, 'content', 'assets', 'asset-map.csv'), 'utf8')).filter(
  (r) => r.status === 'reuse' && r.target.startsWith('site/src/assets/icons/markets/'),
);
const SAFE_PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;
let written = 0;
const problems = [];
for (const row of rows) {
  const source = path.join(projectRoot, ...row.audit_file.split('/'));
  const target = path.join(projectRoot, ...row.target.split('/'));
  if (!fs.existsSync(source)) {
    if (!fs.existsSync(target)) problems.push(`${row.target}: source not available and no committed icon`);
    continue;
  }
  const raw = fs.readFileSync(source, 'utf8');
  const viewBox = /<svg[^>]*\sviewBox="([0-9.\s-]+)"/.exec(raw)?.[1];
  const paths = [...raw.matchAll(/<path\b([^>]*)>/g)].map((m) => {
    const d = /\sd="([^"]+)"/.exec(m[1])?.[1];
    const rule = /\s(?:fill|clip)-rule="(evenodd|nonzero)"/.exec(m[1])?.[1];
    return d && SAFE_PATH.test(d) ? `<path d="${d.trim()}"${rule ? ` fill-rule="${rule}" clip-rule="${rule}"` : ''}/>` : null;
  });
  if (!viewBox || paths.length === 0 || paths.includes(null)) {
    problems.push(`${row.audit_file}: unexpected SVG structure (viewBox or path data)`);
    continue;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.trim()}" fill="currentColor" aria-hidden="true" focusable="false">${paths.join('')}</svg>\n`;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== svg) {
    fs.writeFileSync(target, svg);
    written++;
  }
}
const dir = path.join(siteRoot, 'src', 'assets', 'icons', 'markets');
const present = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.svg')) : [];
for (const f of present) {
  const svg = fs.readFileSync(path.join(dir, f), 'utf8');
  if (/<script|on[a-z]+=|href=|<style|<foreignObject|url\(/i.test(svg)) problems.push(`src/assets/icons/markets/${f}: contains markup that is not allowed`);
  if (!svg.includes('currentColor')) problems.push(`src/assets/icons/markets/${f}: not recoloured to currentColor`);
}
console.log(`clean-icons: ${written} written, ${present.length} icons in src/assets/icons/markets`);
if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
  process.exit(1);
}
