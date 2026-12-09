// Loads design tokens. The repository copy (design-tokens.json) is what Vercel builds from; when the
// planning folder is present next to the repo (owner's machine) it is used and the copy is refreshed.
import fs from 'node:fs';
import path from 'node:path';

export const siteRoot = path.resolve(import.meta.dirname, '..', '..');
const planFile = path.resolve(siteRoot, '..', 'plan', 'design_tokens.json');
const localFile = path.join(siteRoot, 'design-tokens.json');

export function loadTokens({ refreshCopy = false } = {}) {
  if (fs.existsSync(planFile)) {
    const raw = fs.readFileSync(planFile, 'utf8');
    if (refreshCopy) {
      const current = fs.existsSync(localFile) ? fs.readFileSync(localFile, 'utf8') : '';
      if (current.replace(/\r\n/g, '\n') !== raw.replace(/\r\n/g, '\n')) fs.writeFileSync(localFile, raw.replace(/\r\n/g, '\n'));
    }
    return { tokens: JSON.parse(raw), source: 'plan/design_tokens.json' };
  }
  if (!fs.existsSync(localFile)) throw new Error('design-tokens.json not found (neither ../plan/design_tokens.json nor ./design-tokens.json)');
  return { tokens: JSON.parse(fs.readFileSync(localFile, 'utf8')), source: 'design-tokens.json' };
}
