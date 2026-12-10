// Image checks on the prerendered HTML (budget B10): every <img> has width, height and an alt
// attribute; its file (and every srcset candidate) exists in public/; nothing is upscaled; and no
// generated file is wider than 1600 px. Exit 1 on any problem.
import fs from 'node:fs';
import path from 'node:path';
import { listBuiltHtml, siteRoot } from './lib/built-html.mjs';

const pub = path.join(siteRoot, 'public');
const manifest = JSON.parse(fs.readFileSync(path.join(siteRoot, 'src', 'generated', 'image-manifest.json'), 'utf8'));
const problems = [];
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag)?.[1];
const exists = (src) => fs.existsSync(path.join(pub, ...decodeURIComponent(src.split('?')[0]).split('/').filter(Boolean)));
let imgs = 0;
let decorative = 0;
const files = new Set();

for (const { route, file } of listBuiltHtml()) {
  const html = fs.readFileSync(file, 'utf8');
  const body = html.slice(html.indexOf('<body'));
  for (const m of body.matchAll(/<img\s[^>]*>/gi)) {
    imgs++;
    const tag = m[0];
    const src = attr(tag, 'src') ?? '';
    if (!attr(tag, 'width') || !attr(tag, 'height')) problems.push(`${route}: <img src="${src}"> has no width/height`);
    const alt = attr(tag, 'alt');
    if (alt === undefined) problems.push(`${route}: <img src="${src}"> has no alt attribute`);
    else if (alt === '') decorative++;
    if (!src.startsWith('/')) problems.push(`${route}: image is not served from this site: ${src}`);
    else if (!exists(src)) problems.push(`${route}: image file missing: ${src}`);
    files.add(src);
    if (!/loading="(lazy|eager)"/.test(tag) && !/matangi-logo/.test(src)) problems.push(`${route}: <img src="${src}"> has no loading attribute`);
  }
  for (const m of body.matchAll(/<source\s[^>]*srcset="([^"]+)"[^>]*>/gi)) {
    for (const candidate of m[1].split(',')) {
      const src = candidate.trim().split(/\s+/)[0];
      files.add(src);
      if (!exists(src)) problems.push(`${route}: srcset file missing: ${src}`);
    }
  }
}
for (const [id, image] of Object.entries(manifest)) {
  for (const variant of [...image.avif, ...image.webp, image.fallback]) {
    if (variant.width > image.sourceWidth) problems.push(`${id}: ${variant.src} is wider than its source (${variant.width} > ${image.sourceWidth})`);
    if (variant.width > 1600) problems.push(`${id}: ${variant.src} is wider than 1600 px`);
  }
}
console.log(`check-images: ${imgs} <img> elements on ${listBuiltHtml().length} pages (${decorative} decorative with alt=""), ${files.size} distinct files referenced, ${Object.keys(manifest).length} images in the manifest`);
if (problems.length) {
  for (const p of [...new Set(problems)].slice(0, 40)) console.error(`  FAIL ${p}`);
  process.exit(1);
}
console.log('check-images: OK');
