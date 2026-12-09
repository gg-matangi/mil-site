'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { boardStore } from '@/lib/board-store';

export type Frameloop = 'always' | 'demand' | 'never';

/**
 * Render-loop policy for the character canvas (plan/07 §A3):
 *   'always'  while the canvas is on screen, the tab is visible and there was recent activity
 *   'demand'  after `idleAfterMs` without pointer movement or tile activity (pose holds)
 *   'never'   when paused, off-screen, or the tab is hidden
 * Pointer moves only touch a ref; React state changes only when the mode actually changes.
 */
export function useFrameloopPolicy({
  containerRef,
  paused,
  idleAfterMs,
}: {
  containerRef: RefObject<HTMLElement | null>;
  paused: boolean;
  idleAfterMs: number;
}): Frameloop {
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [idle, setIdle] = useState(false);
  const lastActivity = useRef(0);
  const idleRef = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [containerRef]);

  useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState !== 'hidden');
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    lastActivity.current = performance.now();
    const wake = () => {
      lastActivity.current = performance.now();
      if (idleRef.current) {
        idleRef.current = false;
        setIdle(false);
      }
    };
    const timer = window.setInterval(() => {
      if (!idleRef.current && performance.now() - lastActivity.current > idleAfterMs) {
        idleRef.current = true;
        setIdle(true);
      }
    }, 1000);
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });
    const unsubscribe = boardStore.subscribe((state, prev) => {
      if (state.activeTileId !== prev.activeTileId) wake();
    });
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      unsubscribe();
    };
  }, [idleAfterMs]);

  if (paused || !visible || !tabVisible) return 'never';
  return idle ? 'demand' : 'always';
}
