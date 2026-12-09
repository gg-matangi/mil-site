import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';

describe('smoke', () => {
  it('pins exact dependency versions (no ranges)', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [name, version] of Object.entries(all)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('does not depend on Cloudflare tooling (hosting is Vercel)', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies } as Record<string, string>;
    expect(all.wrangler).toBeUndefined();
  });
});
