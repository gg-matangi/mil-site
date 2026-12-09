// assets-source/images/** -> public/images/<folder>/<name>-<width>.{avif,webp} + a JPEG/PNG fallback,
// and src/generated/image-manifest.json (id -> width, height, alt, variants).
// Widths 480 / 768 / 1200 / 1600, never larger than the source (no upscaling). Sequential on
// purpose: some sources are 5000-6000 px wide. Unchanged images are skipped on later runs.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { parseCsv } from './lib/csv.mjs';

const siteRoot = path.resolve(import.meta.dirname, '..');
const sourceDir = path.join(siteRoot, 'assets-source', 'images');
const outDir = path.join(siteRoot, 'public', 'images');
const manifestFile = path.join(siteRoot, 'src', 'generated', 'image-manifest.json');
const WIDTHS = [480, 768, 1200, 1600];
const FALLBACK_MAX = 1200;

const mapFile = path.join(siteRoot, 'content', 'assets', 'asset-map.csv');
const altById = new Map();
if (fs.existsSync(mapFile)) {
  for (const row of parseCsv(fs.readFileSync(mapFile, 'utf8'))) {
    if (!row.target.startsWith('site/assets-source/images/')) continue;
    const id = row.target.replace('site/assets-source/images/', '').replace(/\.[a-z0-9]+$/i, '');
    // File-name style alts ("Customer-Focus") become readable text; real captions are kept.
    altById.set(id, row.alt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim());
  }
}
// Alt text fixed in code where the asset map has none.
const ALT_OVERRIDES = { 'brand/matangi-logo': 'Matangi Industries' };

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
if (!fs.existsSync(sourceDir)) {
  console.error('optimize-images: assets-source/images not found');
  process.exit(1);
}
const sources = walk(sourceDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
const manifest = {};
const wantedOutputs = new Set();
let written = 0;
let skipped = 0;

for (const file of sources) {
  const relPath = path.relative(sourceDir, file).split(path.sep).join('/');
  const id = relPath.replace(/\.[a-z0-9]+$/i, '');
  const folder = path.dirname(relPath);
  const name = path.basename(id);
  const image = sharp(file, { limitInputPixels: 120_000_000 }).rotate();
  const meta = await image.metadata();
  const sourceWidth = meta.autoOrient?.width ?? meta.width;
  const sourceHeight = meta.autoOrient?.height ?? meta.height;
  const widths = [...new Set([...WIDTHS.filter((w) => w < sourceWidth), Math.min(sourceWidth, WIDTHS[WIDTHS.length - 1])])].sort((a, b) => a - b);
  const isPng = /\.png$/i.test(file);
  const fallbackWidth = Math.max(...widths.filter((w) => w <= FALLBACK_MAX), widths[0]);
  const fallbackExt = isPng ? 'png' : 'jpg';
  const sourceMtime = fs.statSync(file).mtimeMs;
  const dir = path.join(outDir, folder);
  fs.mkdirSync(dir, { recursive: true });

  const emit = async (width, ext, encode) => {
    const out = path.join(dir, `${name}-${width}.${ext}`);
    wantedOutputs.add(out);
    if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= sourceMtime) {
      skipped++;
      return;
    }
    await encode(sharp(file, { limitInputPixels: 120_000_000 }).rotate().resize({ width, withoutEnlargement: true })).toFile(out);
    written++;
  };
  for (const w of widths) {
    await emit(w, 'avif', (s) => s.avif({ quality: 50, effort: 4 }));
    await emit(w, 'webp', (s) => s.webp({ quality: 74 }));
  }
  await emit(fallbackWidth, fallbackExt, (s) => (isPng ? s.png({ compressionLevel: 9, palette: meta.channels < 4 }) : s.jpeg({ quality: 78, mozjpeg: true })));

  const maxWidth = widths[widths.length - 1];
  manifest[id] = {
    // Intrinsic size of the largest generated variant: the width/height attributes of the <img>.
    width: maxWidth,
    height: Math.round((sourceHeight / sourceWidth) * maxWidth),
    alt: ALT_OVERRIDES[id] ?? altById.get(id) ?? '',
    fallback: { src: `/images/${folder}/${name}-${fallbackWidth}.${fallbackExt}`, width: fallbackWidth },
    avif: widths.map((w) => ({ src: `/images/${folder}/${name}-${w}.avif`, width: w })),
    webp: widths.map((w) => ({ src: `/images/${folder}/${name}-${w}.webp`, width: w })),
    sourceWidth,
  };
  if (maxWidth > sourceWidth) {
    console.error(`optimize-images: ${id} would be upscaled (${maxWidth} > ${sourceWidth})`);
    process.exit(1);
  }
}

// Remove generated files that no longer have a source (keeps public/images in step with the map).
let removed = 0;
if (fs.existsSync(outDir)) {
  for (const f of walk(outDir)) {
    if (!wantedOutputs.has(f)) {
      fs.rmSync(f);
      removed++;
    }
  }
}
fs.mkdirSync(path.dirname(manifestFile), { recursive: true });
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
const bad = Object.entries(manifest).filter(([, i]) => !i.width || !i.height || i.alt === undefined);
console.log(`optimize-images: ${sources.length} sources -> ${written} files written, ${skipped} up to date, ${removed} stale removed; manifest has ${Object.keys(manifest).length} images`);
if (bad.length) {
  console.error(`optimize-images: manifest entries without width/height/alt: ${bad.map(([id]) => id).join(', ')}`);
  process.exit(1);
}
