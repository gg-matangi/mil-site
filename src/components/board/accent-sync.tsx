'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { boardStore, DEFAULT_ACCENT, DEFAULT_ACCENT_TINT } from '@/lib/board-store';

/** How long the active tile must be unchanged before the page accent follows it. */
const ACCENT_SETTLE_MS = 150;

/**
 * Writes the board store's accent to CSS variables on <html> (plain style.setProperty, no React
 * state). Renders nothing. Lives once in the root layout.
 */
export function AccentSync() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const s = boardStore.getState();
      const isDefault = s.accent === DEFAULT_ACCENT && s.accentTint === DEFAULT_ACCENT_TINT;
      if (isDefault) {
        root.style.removeProperty('--accent');
        root.style.removeProperty('--accent-tint');
      } else {
        root.style.setProperty('--accent', s.accent);
        root.style.setProperty('--accent-tint', s.accentTint);
      }
      if (s.activeTileId) root.setAttribute('data-accent-active', '');
      else root.removeAttribute('data-accent-active');
      if (s.defaultAccent !== DEFAULT_ACCENT) root.setAttribute('data-accent-page', '');
      else root.removeAttribute('data-accent-page');
    };
    apply();
    // Writing a custom property on <html> restyles the whole document (about 25 ms on a desktop,
    // four times that on a slow phone). The write therefore waits until the active tile has been
    // stable for a moment: sweeping the pointer or tabbing quickly across tiles costs one restyle at
    // the end instead of one per tile. Each tile's own colour (CSS) and the 3D character (reads the
    // store every frame) still react at once.
    let timer: number | null = null;
    const unsubscribe = boardStore.subscribe((state, previous) => {
      if (timer !== null) window.clearTimeout(timer);
      // A page-level change (a market or chemistry page setting its own hue, a route change) is not
      // a tile interaction and is applied at once.
      if (state.defaultAccent !== previous.defaultAccent || state.defaultTint !== previous.defaultTint) {
        timer = null;
        apply();
        return;
      }
      timer = window.setTimeout(() => {
        timer = null;
        apply();
      }, ACCENT_SETTLE_MS);
    });
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  // A tile that was hovered/focused when the route changed never gets its leave/blur event.
  useEffect(() => {
    boardStore.getState().reset();
  }, [pathname]);

  return null;
}

/** Sets the page-level accent (market and chemistry pages use their own hue as the default). */
export function PageAccent({ accent, tint }: { accent: string; tint: string }) {
  useEffect(() => {
    boardStore.getState().setDefaults(accent, tint);
    return () => boardStore.getState().setDefaults();
  }, [accent, tint]);
  return null;
}
