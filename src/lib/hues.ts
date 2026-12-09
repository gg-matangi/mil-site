// Hue hex values from the design tokens (server and client safe; tiny JSON subset).
import tokens from '../../design-tokens.json';
import type { Hue } from './content-schemas';

type HueColors = { tint: string; deep: string; ink: string };
const hues = tokens.color.hue as unknown as Record<Hue, HueColors>;

export function hueColors(hue: Hue): HueColors {
  const h = hues[hue];
  return { tint: h.tint, deep: h.deep, ink: h.ink };
}

export const DEFAULT_ACCENT: string = tokens.color.accent.default.value;
export const DEFAULT_ACCENT_TINT: string = tokens.color.accent.defaultTint.value;
