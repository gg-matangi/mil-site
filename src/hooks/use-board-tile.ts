'use client';

import { useMemo } from 'react';
import type { FocusEvent, PointerEvent } from 'react';
import { boardStore, type ActiveTile, type TileSource } from '@/lib/board-store';

function tileFrom(target: EventTarget | null): { el: HTMLElement; tile: ActiveTile } | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>('a[data-tile-id]');
  if (!el) return null;
  const { tileId, tileDeep, tileTint } = el.dataset;
  if (!tileId || !tileDeep || !tileTint) return null;
  return { el, tile: { id: tileId, deep: tileDeep, tint: tileTint } };
}

// The tile's own colour change is pure CSS and paints immediately. Everything the store triggers
// (page accent on <html>, the character's reaction) is decoration, so it runs right AFTER that
// paint instead of inside the input event. This keeps every hover, focus and press short
// (interaction-to-next-paint), also on slow devices with the 3D character running.
//
// Store writes are queued and applied together. Moving from one tile to the next fires "leave A"
// and then "enter B"; applied in one go they change the page accent once (A -> B) instead of twice
// (A -> default -> B), and every accent change restyles the whole document.
type Job = () => void;
let queue: Job[] = [];
let scheduled = false;

function afterPaint(job: Job) {
  queue.push(job);
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    window.setTimeout(() => {
      const jobs = queue;
      queue = [];
      scheduled = false;
      for (const run of jobs) run();
    }, 0);
  });
}

function activateAfterPaint(tile: ActiveTile, el: HTMLElement, source: TileSource) {
  afterPaint(() => boardStore.getState().activate(tile, el, source));
}

function clearTile(id: string) {
  // Queued behind any pending activation of the same tile, so a tile that is entered and left
  // within one frame ends up inactive.
  afterPaint(() => boardStore.getState().clear(id));
}

/**
 * Event handlers for a board container (plan/07 §B5). One set of delegated listeners per board,
 * no per-tile component and no React state: handlers only write to the board store.
 *  - mouse/pen hover -> activate(…, 'pointer'), leave -> clear(id)
 *  - keyboard focus  -> activate(…, 'focus'),   blur  -> clear(id)
 *  - touch press     -> activate(…, 'press') (the tap then navigates like any link)
 */
export function useBoardTile() {
  return useMemo(
    () => ({
      onPointerOver(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === 'touch') return;
        const hit = tileFrom(event.target);
        if (!hit) return;
        // Ignore moves between children of the same tile.
        if (event.relatedTarget instanceof Node && hit.el.contains(event.relatedTarget)) return;
        activateAfterPaint(hit.tile, hit.el, 'pointer');
      },
      onPointerOut(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === 'touch') return;
        const hit = tileFrom(event.target);
        if (!hit) return;
        if (event.relatedTarget instanceof Node && hit.el.contains(event.relatedTarget)) return;
        clearTile(hit.tile.id);
      },
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.pointerType !== 'touch') return;
        const hit = tileFrom(event.target);
        if (hit) activateAfterPaint(hit.tile, hit.el, 'press');
      },
      onPointerCancel(event: PointerEvent<HTMLElement>) {
        const hit = tileFrom(event.target);
        if (hit) clearTile(hit.tile.id);
      },
      onFocus(event: FocusEvent<HTMLElement>) {
        const hit = tileFrom(event.target);
        if (hit) activateAfterPaint(hit.tile, hit.el, 'focus');
      },
      onBlur(event: FocusEvent<HTMLElement>) {
        const hit = tileFrom(event.target);
        if (hit) clearTile(hit.tile.id);
      },
    }),
    [],
  );
}
