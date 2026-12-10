// Decides whether the 3D character may run on this device (plan/07 §A8).
// Pure function + a thin browser reader, so the heuristics are unit-tested without a browser.
// Missing browser APIs (deviceMemory and connection are Chromium-only) mean "unknown", never "low".

export type Capability = 'full' | 'reduced' | 'none';

export type CapabilityInput = {
  reducedMotion: boolean;
  webgl: boolean;
  saveData?: boolean;
  effectiveType?: string;
  /** GB, as reported by navigator.deviceMemory (0.25 … 8). */
  deviceMemory?: number;
  hardwareConcurrency?: number;
  /** Set by the `?no3d=1` query flag (tests and the throttled comparison). */
  forceOff?: boolean;
};

const SLOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g']);

export function evaluateCapability(input: CapabilityInput): Capability {
  if (input.forceOff) return 'none';
  if (input.reducedMotion) return 'none';
  if (!input.webgl) return 'none';
  if (input.saveData === true) return 'none';
  if (input.effectiveType !== undefined && SLOW_CONNECTIONS.has(input.effectiveType)) return 'none';
  if (input.deviceMemory !== undefined && input.deviceMemory < 4) return 'none';
  if (input.hardwareConcurrency !== undefined && input.hardwareConcurrency <= 2) return 'none';
  if (input.hardwareConcurrency !== undefined && input.hardwareConcurrency <= 4) return 'reduced';
  if (input.deviceMemory === 4) return 'reduced';
  return 'full';
}

/** Battery rule: on battery and below 20 % -> switch the character off. */
export function shouldDowngradeForBattery(battery: { charging: boolean; level: number } | null | undefined): boolean {
  if (!battery) return false;
  return battery.charging === false && battery.level < 0.2;
}

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

type NavigatorExtras = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
  deviceMemory?: number;
  getBattery?: () => Promise<{ charging: boolean; level: number }>;
};

export function readCapabilityInput(): CapabilityInput {
  const nav = navigator as NavigatorExtras;
  return {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    webgl: hasWebGL(),
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    forceOff: new URLSearchParams(window.location.search).get('no3d') === '1',
  };
}

export function detectCapability(): Capability {
  return evaluateCapability(readCapabilityInput());
}

/** Async and optional (Chromium only): resolves true when the battery rule says "switch off". */
export async function batterySaysOff(): Promise<boolean> {
  try {
    const nav = navigator as NavigatorExtras;
    if (typeof nav.getBattery !== 'function') return false;
    return shouldDowngradeForBattery(await nav.getBattery());
  } catch {
    return false;
  }
}

/**
 * Runtime guard: measures real frame times in consecutive windows of `windowMs` for as long as the
 * character renders, and reports 'slow' as soon as one window averages above `slowFrameMs`
 * (the caller then switches the character off for good). A single long gap (tab hidden, animation
 * paused, canvas scrolled away and back) is a resume, not a slow frame, and is ignored.
 */
export function createFrameBudget({ windowMs = 2000, slowFrameMs = 50, gapMs = 250 } = {}) {
  let elapsed = 0;
  let frames = 0;
  let verdict: 'measuring' | 'ok' | 'slow' = 'measuring';
  return {
    /** Feed one frame duration in milliseconds; returns the verdict so far ('slow' is final). */
    sample(frameMs: number): 'measuring' | 'ok' | 'slow' {
      if (verdict === 'slow' || frameMs >= gapMs) return verdict;
      elapsed += frameMs;
      frames++;
      if (elapsed >= windowMs) {
        verdict = elapsed / frames > slowFrameMs ? 'slow' : 'ok';
        elapsed = 0;
        frames = 0;
      }
      return verdict;
    },
    get verdict() {
      return verdict;
    },
  };
}

/** `?force3d=1` keeps the character running even when the runtime guard would switch it off (tests, demos). */
export function runtimeGuardDisabled(): boolean {
  return new URLSearchParams(window.location.search).get('force3d') === '1';
}
