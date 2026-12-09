import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLEAR_DELAY_MS, createBoardStore, DEFAULT_ACCENT, DEFAULT_ACCENT_TINT } from '@/lib/board-store';

const agro = { id: 'market:agrochemicals', deep: '#1E6B3A', tint: '#EAF6EE' };
const textile = { id: 'market:textile', deep: '#3343A0', tint: '#ECEFFB' };
const fakeEl = { getBoundingClientRect: () => ({ left: 10, top: 20, width: 160, height: 148 }) } as unknown as Element;

describe('board store', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts on the brand-blue default accent', () => {
    const s = createBoardStore().getState();
    expect(s.activeTileId).toBeNull();
    expect(s.accent).toBe('#2C6598');
    expect(s.accentTint).toBe('#EEF3F9');
    expect(CLEAR_DELAY_MS).toBe(80);
  });

  it('activate sets tile, hue, rect and source', () => {
    const store = createBoardStore();
    store.getState().activate(agro, fakeEl, 'focus');
    const s = store.getState();
    expect(s.activeTileId).toBe('market:agrochemicals');
    expect(s.accent).toBe('#1E6B3A');
    expect(s.accentTint).toBe('#EAF6EE');
    expect(s.activeTileRect).toEqual({ x: 10, y: 20, w: 160, h: 148 });
    expect(s.source).toBe('focus');
    expect(s.activations).toBe(1);
  });

  it('clear is debounced by 80 ms', () => {
    const store = createBoardStore();
    store.getState().activate(agro, fakeEl, 'pointer');
    store.getState().clear(agro.id);
    vi.advanceTimersByTime(79);
    expect(store.getState().activeTileId).toBe(agro.id);
    vi.advanceTimersByTime(1);
    expect(store.getState().activeTileId).toBeNull();
    expect(store.getState().accent).toBe(DEFAULT_ACCENT);
    expect(store.getState().accentTint).toBe(DEFAULT_ACCENT_TINT);
  });

  it('moving between adjacent tiles never flashes back to the default', () => {
    const store = createBoardStore();
    const seen: string[] = [];
    store.subscribe((s) => seen.push(s.accent));
    store.getState().activate(agro, fakeEl, 'pointer');
    store.getState().clear(agro.id);
    vi.advanceTimersByTime(30);
    store.getState().activate(textile, fakeEl, 'pointer');
    vi.advanceTimersByTime(200);
    expect(store.getState().activeTileId).toBe(textile.id);
    expect(seen).not.toContain(DEFAULT_ACCENT);
    expect(store.getState().activations).toBe(2);
  });

  it('clear(id) ignores an id that is not the active tile', () => {
    const store = createBoardStore();
    store.getState().activate(textile, fakeEl, 'focus');
    store.getState().clear(agro.id);
    vi.advanceTimersByTime(500);
    expect(store.getState().activeTileId).toBe(textile.id);
  });

  it('clear() without an id clears whatever is active', () => {
    const store = createBoardStore();
    store.getState().activate(textile, null, 'press');
    expect(store.getState().activeTileRect).toBeNull();
    store.getState().clear();
    vi.advanceTimersByTime(CLEAR_DELAY_MS);
    expect(store.getState().activeTileId).toBeNull();
  });

  it('page defaults: clearing returns to the page hue, reset is immediate', () => {
    const store = createBoardStore();
    store.getState().setDefaults('#7A2E78', '#F6ECF6');
    expect(store.getState().accent).toBe('#7A2E78');
    store.getState().activate(agro, fakeEl, 'pointer');
    expect(store.getState().accent).toBe('#1E6B3A');
    store.getState().reset();
    expect(store.getState().activeTileId).toBeNull();
    expect(store.getState().accent).toBe('#7A2E78');
    store.getState().setDefaults();
    expect(store.getState().accent).toBe(DEFAULT_ACCENT);
  });

  it('re-activating the same tile does not count as a new activation', () => {
    const store = createBoardStore();
    store.getState().activate(agro, fakeEl, 'pointer');
    store.getState().activate(agro, fakeEl, 'pointer');
    expect(store.getState().activations).toBe(1);
  });
});
