// Generates, from the company logo PNG only (no fonts rendered, no third-party art):
//  - public/og/default.png        1200x630 Open Graph image: logo on paper + the 8-hue accent strip
//  - public/favicon.ico, icon-32.png, apple-touch-icon.png, icon-512.png
//    TEMPORARY icons: the "m" mark cropped from the raster logo (PH-17, until a vector logo arrives).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { loadTokens, siteRoot } from './lib/tokens.mjs';

const logoFile = path.join(siteRoot, 'assets-source', 'images', 'brand', 'matangi-logo.png');
if (!fs.existsSync(logoFile)) {
  console.error('build-og-image: assets-source/images/brand/matangi-logo.png is missing');
  process.exit(1);
}
const { tokens } = loadTokens();
const hueOrder = ['green', 'plum', 'coral', 'indigo', 'amber', 'teal', 'slate', 'cyan'];
const pub = path.join(siteRoot, 'public');
fs.mkdirSync(path.join(pub, 'og'), { recursive: true });

// ---- OG image --------------------------------------------------------------------------------
const W = 1200;
const H = 630;
const seg = W / hueOrder.length;
const strip = hueOrder.map((h, i) => `<rect x="${i * seg}" y="0" width="${seg}" height="16" fill="${tokens.color.hue[h].deep}"/>`).join('');
const background = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${tokens.color.neutral.paper.value}"/>${strip}<rect x="0" y="${H - 6}" width="${W}" height="6" fill="${tokens.color.brand.gold.value}"/></svg>`,
);
const logo = sharp(logoFile);
const meta = await logo.metadata();
await sharp(background)
  .composite([{ input: await logo.toBuffer(), left: Math.round((W - meta.width) / 2), top: Math.round((H - meta.height) / 2) }])
  .png({ compressionLevel: 9 })
  .toFile(path.join(pub, 'og', 'default.png'));

// ---- temporary favicons: crop the mark (everything left of the first wide transparent gap) -----
const { data, info } = await sharp(logoFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const columnHasInk = (x) => {
  for (let y = 0; y < info.height; y++) if (data[(y * info.width + x) * 4 + 3] > 24) return true;
  return false;
};
let start = 0;
while (start < info.width && !columnHasInk(start)) start++;
let end = start;
let gap = 0;
for (let x = start; x < info.width; x++) {
  if (columnHasInk(x)) {
    end = x;
    gap = 0;
  } else if (++gap >= 10) break;
}
const markWidth = end - start + 1;
if (markWidth < 20 || markWidth > info.width * 0.6) {
  console.error(`build-og-image: could not isolate the logo mark (found width ${markWidth}px)`);
  process.exit(1);
}
const mark = await sharp(logoFile).extract({ left: start, top: 0, width: markWidth, height: info.height }).trim().toBuffer();
const icon = async (size) => {
  const inner = Math.round(size * 0.72);
  const resized = await sharp(mark).resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: '#FFFFFF' } })
    .composite([{ input: resized, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
};
const png32 = await icon(32);
fs.writeFileSync(path.join(pub, 'icon-32.png'), png32);
fs.writeFileSync(path.join(pub, 'apple-touch-icon.png'), await icon(180));
fs.writeFileSync(path.join(pub, 'icon-512.png'), await icon(512));
// ICO container holding the 32 px PNG (PNG-in-ICO is supported by all current browsers).
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt8(0, 8);
header.writeUInt8(0, 9);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png32.length, 14);
header.writeUInt32LE(22, 18);
fs.writeFileSync(path.join(pub, 'favicon.ico'), Buffer.concat([header, png32]));
console.log(`build-og-image: og/default.png (${W}x${H}); temporary favicons from the logo mark (${markWidth}px wide crop)`);
