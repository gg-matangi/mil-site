// Shared state of the reaction board (plan/07 §A7): a zustand vanilla store, readable from the 3D
// render loop with getState() (no React re-render per frame) and from AccentSync via subscribe().
import { createStore } from 'zustand/vanilla';

export const DEFAULT_ACCENT = '#2C6598';
export const DEFAULT_ACCENT_TINT = '#EEF3F9';
export const CLEAR_DELAY_MS = 80;

export type TileSource = 'pointer' | 'focus' | 'press' | null;
export type TileRect = { x: number; y: number; w: number; h: number };
export type ActiveTile = { id: string; deep: string; tint: string };

export type BoardState = {
  activeTileId: string | null;
  /** Hex: the active tile's deep hue, otherwise the page default (brand blue unless a page sets one). */
  accent: string;
  accentTint: string;
  /** Page-level default (market/chemistry pages use their own hue). */
  defaultAccent: string;
  defaultTint: string;
  /** Viewport rectangle of the active tile, for the character's look-at. */
  activeTileRect: TileRect | null;
  source: TileSource;
  /** Increases on every activation: lets listeners fire one-shot reactions. */
  activations: number;
  activate(tile: ActiveTile, el: Element | null, source: TileSource): void;
  /** Clears after 80 ms, and only if `id` (when given) is still the active tile. */
  clear(id?: string): void;
  setDefaults(accent?: string, tint?: string): void;
  /** Immediate reset (route change). */
  reset(): void;
};

export function createBoardStore() {
  let clearTimer: ReturnType<typeof setTimeout> | null = null;
  const cancelClear = () => {
    if (clearTimer !== null) {
      clearTimeout(clearTimer);
      clearTimer = null;
    }
  };

  return createStore<BoardState>()((set, get) => ({
    activeTileId: null,
    accent: DEFAULT_ACCENT,
    accentTint: DEFAULT_ACCENT_TINT,
    defaultAccent: DEFAULT_ACCENT,
    defaultTint: DEFAULT_ACCENT_TINT,
    activeTileRect: null,
    source: null,
    activations: 0,

    activate(tile, el, source) {
      cancelClear();
      let rect: TileRect | null = null;
      if (el && typeof el.getBoundingClientRect === 'function') {
        const r = el.getBoundingClientRect();
        rect = { x: r.left, y: r.top, w: r.width, h: r.height };
      }
      const state = get();
      if (state.activeTileId === tile.id && state.source === source) {
        set({ activeTileRect: rect });
        return;
      }
      set({
        activeTileId: tile.id,
        accent: tile.deep,
        accentTint: tile.tint,
        activeTileRect: rect,
        source,
        activations: state.activeTileId === tile.id ? state.activations : state.activations + 1,
      });
    },

    clear(id) {
      if (id !== undefined && get().activeTileId !== id) return;
      cancelClear();
      clearTimer = setTimeout(() => {
        clearTimer = null;
        const state = get();
        if (id !== undefined && state.activeTileId !== id) return;
        set({
          activeTileId: null,
          accent: state.defaultAccent,
          accentTint: state.defaultTint,
          activeTileRect: null,
          source: null,
        });
      }, CLEAR_DELAY_MS);
    },

    setDefaults(accent = DEFAULT_ACCENT, tint = DEFAULT_ACCENT_TINT) {
      const state = get();
      set(
        state.activeTileId === null
          ? { defaultAccent: accent, defaultTint: tint, accent, accentTint: tint }
          : { defaultAccent: accent, defaultTint: tint },
      );
    },

    reset() {
      cancelClear();
      const state = get();
      set({
        activeTileId: null,
        accent: state.defaultAccent,
        accentTint: state.defaultTint,
        activeTileRect: null,
        source: null,
      });
    },
  }));
}

/** The one store shared by the page board, the header mini-board, AccentSync and the 3D character. */
export const boardStore = createBoardStore();
