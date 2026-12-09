// One place for everything a model swap touches (see CHARACTER_HANDOFF.md).

/** Change this to '/models/character.glb' when the commissioned model is dropped into public/models/. */
export const CHARACTER_MODEL_URL = '/models/character-placeholder.glb';

/** True while the in-house procedural placeholder is in use (exposed as data-placeholder on the stage). */
export const CHARACTER_IS_PLACEHOLDER = CHARACTER_MODEL_URL.includes('placeholder');

export const CLIPS = {
  idle: 'idle',
  lookAround: 'lookAround',
  reactToTile: 'reactToTile',
  intro: 'intro',
  blink: 'blink',
} as const;
export type ClipName = (typeof CLIPS)[keyof typeof CLIPS];

export const NODES = { head: 'head', neck: 'neck', eyeL: 'eye-l', eyeR: 'eye-r' } as const;
export const HEAD_MATERIAL = 'head-tint';

export const CHARACTER = {
  /** Damping constants (plan/07 §A6, design tokens motion.accent). */
  tintLambda: 6,
  lookAtLambda: 8,
  /** Look-at limits in radians (±35° yaw, ±20° pitch) and the share of the clip's own head motion kept. */
  maxYaw: (35 * Math.PI) / 180,
  maxPitch: (20 * Math.PI) / 180,
  clipShare: 0.3,
  crossfadeSeconds: 0.3,
  reactDebounceMs: 600,
  blinkEveryMs: [6000, 10000] as const,
  lookAroundEveryMs: [20000, 30000] as const,
  /** Render loop drops to 'demand' after this long without pointer/tile activity. */
  idleAfterMs: { full: 12000, reduced: 6000 } as const,
  /** Average frame time above this over the first 2 s switches the character off. */
  slowFrameMs: 50,
  slowWindowMs: 2000,
  dpr: { full: [1, 1.5] as [number, number], reduced: [1, 1.25] as [number, number] },
  camera: { fov: 30, position: [0, 0.8, 4.27] as [number, number, number], target: [0, 0.8, 0] as [number, number, number] },
} as const;

export const STORAGE = {
  introSeen: 'matangi:intro-seen',
  paused: 'matangi:3d-paused',
} as const;


export const DEFAULT_CAPTION = 'Animated guide: a surfactant molecule that reacts when you choose a market or chemistry.';
