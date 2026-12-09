'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { boardStore, DEFAULT_ACCENT, DEFAULT_ACCENT_TINT } from '@/lib/board-store';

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
    return boardStore.subscribe(apply);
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
