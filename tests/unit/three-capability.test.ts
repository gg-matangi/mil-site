import { describe, expect, it } from 'vitest';
import { createFrameBudget, evaluateCapability, shouldDowngradeForBattery, type Capability, type CapabilityInput } from '@/lib/three-capability';

const base: CapabilityInput = { reducedMotion: false, webgl: true };

const table: [string, CapabilityInput, Capability][] = [
  ['reduced motion -> none', { ...base, reducedMotion: true, hardwareConcurrency: 16, deviceMemory: 8 }, 'none'],
  ['no WebGL -> none', { ...base, webgl: false, hardwareConcurrency: 16, deviceMemory: 8 }, 'none'],
  ['saveData -> none', { ...base, saveData: true, hardwareConcurrency: 8, deviceMemory: 8 }, 'none'],
  ['3g connection -> none', { ...base, effectiveType: '3g', hardwareConcurrency: 8, deviceMemory: 8 }, 'none'],
  ['slow-2g connection -> none', { ...base, effectiveType: 'slow-2g' }, 'none'],
  ['4g connection is fine', { ...base, effectiveType: '4g', hardwareConcurrency: 8, deviceMemory: 8 }, 'full'],
  ['deviceMemory 2 -> none', { ...base, deviceMemory: 2, hardwareConcurrency: 8 }, 'none'],
  ['hardwareConcurrency 2 -> none', { ...base, hardwareConcurrency: 2, deviceMemory: 8 }, 'none'],
  ['hardwareConcurrency 4 -> reduced', { ...base, hardwareConcurrency: 4, deviceMemory: 8 }, 'reduced'],
  ['deviceMemory 4 -> reduced', { ...base, hardwareConcurrency: 8, deviceMemory: 4 }, 'reduced'],
  ['8 cores + 8 GB -> full', { ...base, hardwareConcurrency: 8, deviceMemory: 8 }, 'full'],
  ['unknown memory and cores (Safari/Firefox) -> full, not low', { ...base }, 'full'],
  ['unknown memory, 8 cores -> full', { ...base, hardwareConcurrency: 8 }, 'full'],
  ['?no3d=1 -> none', { ...base, hardwareConcurrency: 8, deviceMemory: 8, forceOff: true }, 'none'],
  ['reduced motion wins over everything', { reducedMotion: true, webgl: false, saveData: true }, 'none'],
];

describe('evaluateCapability', () => {
  it.each(table)('%s', (_name, input, expected) => {
    expect(evaluateCapability(input)).toBe(expected);
  });
});

describe('battery downgrade', () => {
  it('downgrades only when discharging below 20 %', () => {
    expect(shouldDowngradeForBattery({ charging: false, level: 0.15 })).toBe(true);
    expect(shouldDowngradeForBattery({ charging: true, level: 0.05 })).toBe(false);
    expect(shouldDowngradeForBattery({ charging: false, level: 0.2 })).toBe(false);
    expect(shouldDowngradeForBattery({ charging: false, level: 0.8 })).toBe(false);
  });

  it('treats a missing Battery API as unknown (no downgrade)', () => {
    expect(shouldDowngradeForBattery(undefined)).toBe(false);
    expect(shouldDowngradeForBattery(null)).toBe(false);
  });
});

describe('runtime frame budget', () => {
  it('reports ok for a device that holds 60 fps', () => {
    const budget = createFrameBudget();
    let verdict = budget.verdict;
    for (let i = 0; i < 200 && verdict === 'measuring'; i++) verdict = budget.sample(16.7);
    expect(verdict).toBe('ok');
  });

  it('reports slow when the average frame takes more than 50 ms over 2 s', () => {
    const budget = createFrameBudget();
    let verdict = budget.verdict;
    for (let i = 0; i < 100 && verdict === 'measuring'; i++) verdict = budget.sample(80);
    expect(verdict).toBe('slow');
  });

  it('ignores resume gaps (paused, hidden tab) instead of counting them as slow frames', () => {
    const budget = createFrameBudget();
    budget.sample(16);
    expect(budget.sample(4000)).toBe('measuring');
    let verdict = budget.verdict;
    for (let i = 0; i < 200 && verdict === 'measuring'; i++) verdict = budget.sample(16.7);
    expect(verdict).toBe('ok');
  });

  it('keeps measuring after a good window and switches off when the device slows down later', () => {
    const budget = createFrameBudget({ windowMs: 100 });
    for (let i = 0; i < 10; i++) budget.sample(20);
    expect(budget.verdict).toBe('ok');
    let verdict = budget.verdict;
    for (let i = 0; i < 5 && verdict !== 'slow'; i++) verdict = budget.sample(90);
    expect(verdict).toBe('slow');
    // 'slow' is final.
    for (let i = 0; i < 50; i++) budget.sample(10);
    expect(budget.verdict).toBe('slow');
  });
});
