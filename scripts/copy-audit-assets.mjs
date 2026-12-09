// Copies reusable originals from the audit into the repository, as listed in
// content/assets/asset-map.csv (a copy of plan/asset_map.csv):
//   reuse, reuse-small               -> assets-source/images/<folder>/<name>
//   reuse-if-post-migrated           -> only when a post in content/blog uses that image
//   reuse-after-owner-check (PDFs)   -> public/documents/certificates/, only when
//                                       content/site/certifications.json has publish: true for it
// Never copied: do-not-reuse, third-party-mark, verify-rights, review, optional.
// The audit folder is read-only and exists only on the owner's machine. Without it the script
// just checks what is already committed, so a clone of this repository builds on its own.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { parseCsv } from './lib/csv.mjs';

const siteRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(siteRoot, '..');
const auditDir = path.join(projectRoot, 'audit');
const mapFile = path.join(siteRoot, 'content', 'assets', 'asset-map.csv');
const planMap = path.join(projectRoot, 'plan', 'asset_map.csv');
if (!fs.existsSync(mapFile) && fs.existsSync(planMap)) fs.copyFileSync(planMap, mapFile);
if (!fs.existsSync(mapFile)) {
  console.error('copy-audit-assets: content/assets/asset-map.csv is missing');
  process.exit(1);
}
const rows = parseCsv(fs.readFileSync(mapFile, 'utf8'));
const NEVER = new Set(['do-not-reuse', 'third-party-mark', 'verify-rights', 'review']);
const rel = (p) => path.relative(siteRoot, p).split(path.sep).join('/');
const targetOf = (row) => (row.target ? path.join(projectRoot, ...row.target.split('/')) : null);

// Blog images in use (front matter `image: blog/<name>`), certificates cleared for publication.
const blogDir = path.join(siteRoot, 'content', 'blog');
const usedBlogImages = new Set();
if (fs.existsSync(blogDir)) {
  for (const f of fs.readdirSync(blogDir).filter((n) => n.endsWith('.mdx'))) {
    const text = fs.readFileSync(path.join(blogDir, f), 'utf8').replace(/\r\n/g, '\n');
    const end = text.indexOf('\n---', 4);
    const front = end > 0 ? parseYaml(text.slice(4, end + 1)) : {};
    if (front?.image) usedBlogImages.add(String(front.image));
  }
}
const certFile = path.join(siteRoot, 'content', 'site', 'certifications.json');
const published = new Set(
  fs.existsSync(certFile) ? JSON.parse(fs.readFileSync(certFile, 'utf8')).certificates.filter((c) => c.publish && c.file).map((c) => c.file) : [],
);

function wanted(row) {
  const target = row.target;
  if (!target) return false;
  if (target.startsWith('site/src/assets/icons/')) return false; // handled by clean-icons.mjs
  if (row.status === 'reuse' || row.status === 'reuse-small') return true;
  if (row.status === 'reuse-if-post-migrated') {
    const id = target.replace('site/assets-source/images/', '').replace(/\.[a-z0-9]+$/i, '');
    return usedBlogImages.has(id);
  }
  if (row.status === 'reuse-after-owner-check') return published.has(target.replace('site/public', ''));
  return false;
}

const haveAudit = fs.existsSync(auditDir);
let copied = 0;
let kept = 0;
const allowedTargets = new Set();
const missing = [];
for (const row of rows) {
  if (!wanted(row)) continue;
  const target = targetOf(row);
  allowedTargets.add(path.resolve(target));
  const source = path.join(projectRoot, ...row.audit_file.split('/'));
  if (haveAudit && fs.existsSync(source)) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const same = fs.existsSync(target) && fs.statSync(target).size === fs.statSync(source).size;
    if (!same) {
      fs.copyFileSync(source, target);
      copied++;
    } else kept++;
  } else if (fs.existsSync(target)) kept++;
  else missing.push(rel(target));
}

// Self-check: everything under assets-source/ and public/documents/certificates/ must come from an
// allowed row; nothing may come from a row that must not be reused.
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : []);
const present = [...walk(path.join(siteRoot, 'assets-source')), ...walk(path.join(siteRoot, 'public', 'documents', 'certificates'))];
const forbiddenTargets = new Map(rows.filter((r) => NEVER.has(r.status) && r.target).map((r) => [path.resolve(targetOf(r)), r.status]));
const forbiddenNames = new Map(rows.filter((r) => NEVER.has(r.status)).map((r) => [path.basename(r.audit_file).toLowerCase(), r.status]));
const problems = [];
for (const file of present) {
  const abs = path.resolve(file);
  if (forbiddenTargets.has(abs)) problems.push(`${rel(file)} comes from a "${forbiddenTargets.get(abs)}" row`);
  else if (!allowedTargets.has(abs)) {
    const status = forbiddenNames.get(path.basename(file).toLowerCase());
    problems.push(`${rel(file)} is not an allowed target in asset-map.csv${status ? ` (same file name as a "${status}" row)` : ''}`);
  }
}
console.log(`copy-audit-assets: ${copied} copied, ${kept} already in place, ${present.length} files checked${haveAudit ? '' : ' (audit folder not present: using committed files)'}`);
if (missing.length) {
  for (const m of missing) console.error(`  MISSING ${m} (source not available)`);
}
if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
}
if (missing.length || problems.length) process.exit(1);
console.log('copy-audit-assets: self-check OK (no file from do-not-reuse, third-party-mark, verify-rights or review rows)');
