// Copies the unmodified IBM Plex latin woff2 files and the OFL licence from the fontsource packages
// into src/assets/fonts/. The files are committed, so a build needs only this repository.
// "Plex" is a Reserved Font Name: the files are copied byte-for-byte, never subset or renamed inside.
import fs from 'node:fs';
import path from 'node:path';

const siteRoot = path.resolve(import.meta.dirname, '..');
const dest = path.join(siteRoot, 'src', 'assets', 'fonts');
const wanted = [
  { pkg: '@fontsource-variable/ibm-plex-sans', file: 'ibm-plex-sans-latin-wght-normal.woff2' },
  { pkg: '@fontsource/ibm-plex-mono', file: 'ibm-plex-mono-latin-500-normal.woff2' },
];
fs.mkdirSync(dest, { recursive: true });
for (const { pkg, file } of wanted) {
  const filesDir = path.join(siteRoot, 'node_modules', pkg, 'files');
  if (!fs.existsSync(filesDir)) {
    console.error(`copy-fonts: package ${pkg} is not installed (run npm ci).`);
    process.exit(1);
  }
  const available = fs.readdirSync(filesDir);
  if (!available.includes(file)) {
    console.error(`copy-fonts: expected ${file} in ${pkg}/files but found:\n  ${available.filter((f) => f.includes('latin') && f.endsWith('.woff2')).join('\n  ')}`);
    process.exit(1);
  }
  fs.copyFileSync(path.join(filesDir, file), path.join(dest, file));
  const version = JSON.parse(fs.readFileSync(path.join(siteRoot, 'node_modules', pkg, 'package.json'), 'utf8')).version;
  console.log(`copy-fonts: ${file} (${fs.statSync(path.join(dest, file)).size} bytes) from ${pkg}@${version}`);
}
const licence = path.join(siteRoot, 'node_modules', '@fontsource-variable', 'ibm-plex-sans', 'LICENSE');
fs.copyFileSync(licence, path.join(dest, 'OFL-ibm-plex.txt'));
console.log('copy-fonts: OFL-ibm-plex.txt copied');
