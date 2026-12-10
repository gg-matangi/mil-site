// Loads design tokens from the repository copy (design-tokens.json). It started as a copy of
// plan/design_tokens.json and is now the only source: the build never reads the planning folder, so
// it gives the same result on the owner's machine, in a clean clone and on Vercel.
// Differences from the plan file are listed in DECISIONS.md (DV-45: text measures in em, not ch).
import fs from 'node:fs';
import path from 'node:path';

export const siteRoot = path.resolve(import.meta.dirname, '..', '..');
const localFile = path.join(siteRoot, 'design-tokens.json');

export function loadTokens() {
  if (!fs.existsSync(localFile)) throw new Error('design-tokens.json not found in the repository root');
  return { tokens: JSON.parse(fs.readFileSync(localFile, 'utf8')), source: 'design-tokens.json' };
}
