import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPairs, checkDeclaredRatios, checkPairs, contrastRatio, TEXT } from '../../scripts/lib/contrast.mjs';

const tokens = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'design-tokens.json'), 'utf8'));

describe('contrast maths', () => {
  it('computes the reference values of the WCAG formula', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#0F1B2D', '#FFFFFF')).toBeCloseTo(17.28, 1);
    expect(contrastRatio('#2C6598', '#FFFFFF')).toBeCloseTo(6.14, 1);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#1E6B3A', '#EAF6EE')).toBeCloseTo(contrastRatio('#EAF6EE', '#1E6B3A'), 10);
  });
});

describe('design token pairs', () => {
  const results = checkPairs(buildPairs(tokens));

  it('every pair used by the components passes its threshold', () => {
    expect(results.filter((r) => !r.pass)).toEqual([]);
    expect(results.length).toBeGreaterThan(70);
  });

  it('covers the owner-added signal colour (ink text on the fill, deep variant for text on paper)', () => {
    const names = results.map((r) => r.name);
    expect(names).toContain('ink on brand-signal (CTA fill)');
    expect(names).toContain('brand-signal-deep on paper');
  });

  it('the ratios written in the token file match the computed ones', () => {
    expect(checkDeclaredRatios(tokens).filter((d) => !d.pass)).toEqual([]);
  });

  it('rejects a failing pair (fixture: old site body text #999 on white, and white on signal)', () => {
    const failing = checkPairs([
      { name: 'old body text', fg: '#999999', bg: '#FFFFFF', min: TEXT, kind: 'text' },
      { name: 'white text on signal fill', fg: '#FFFFFF', bg: tokens.color.brand.signal.value, min: TEXT, kind: 'text' },
    ]);
    expect(failing.map((f) => f.pass)).toEqual([false, false]);
    expect(failing[0]!.ratio).toBeCloseTo(2.85, 1);
  });
});
