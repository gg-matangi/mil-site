import fs from 'node:fs';
import path from 'node:path';

const cache = new Map<string, string | null>();

/**
 * Inlines a cleaned company market icon (src/assets/icons/markets/<name>.svg, written by
 * scripts/clean-icons.mjs from the audit's own SVGs, recoloured to currentColor). Server only.
 * Renders nothing when the file does not exist yet.
 */
export function MarketIcon({ name }: { name: string }) {
  if (!/^[a-z0-9-]+$/.test(name)) return null;
  if (!cache.has(name)) {
    const file = path.join(process.cwd(), 'src', 'assets', 'icons', 'markets', `${name}.svg`);
    cache.set(name, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
  }
  const svg = cache.get(name);
  if (!svg) return null;
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
