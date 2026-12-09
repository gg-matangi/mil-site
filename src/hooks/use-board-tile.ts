'use client';

import { useMemo } from 'react';
import type { FocusEvent, PointerEvent } from 'react';
import { boardStore, type ActiveTile } from '@/lib/board-store';

function tileFrom(target: EventTarget | null): { el: HTMLElement; tile: ActiveTile } | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>('a[data-tile-id]');
  if (!el) return null;
  const { tileId, tileDeep, tileTint } = el.dataset;
  if (!tileId || !tileDeep || !tileTint) return null;
  return { el, tile: { id: tileId, deep: tileDeep, tint: tileTint } };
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
        boardStore.getState().activate(hit.tile, hit.el, 'pointer');
      },
      onPointerOut(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === 'touch') return;
        const hit = tileFrom(event.target);
        if (!hit) return;
        if (event.relatedTarget instanceof Node && hit.el.contains(event.relatedTarget)) return;
        boardStore.getState().clear(hit.tile.id);
      },
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.pointerType !== 'touch') return;
        const hit = tileFrom(event.target);
        if (hit) boardStore.getState().activate(hit.tile, hit.el, 'press');
      },
      onPointerCancel(event: PointerEvent<HTMLElement>) {
        const hit = tileFrom(event.target);
        if (hit) boardStore.getState().clear(hit.tile.id);
      },
      onFocus(event: FocusEvent<HTMLElement>) {
        const hit = tileFrom(event.target);
        if (hit) boardStore.getState().activate(hit.tile, hit.el, 'focus');
      },
      onBlur(event: FocusEvent<HTMLElement>) {
        const hit = tileFrom(event.target);
        if (hit) boardStore.getState().clear(hit.tile.id);
      },
    }),
    [],
  );
}
