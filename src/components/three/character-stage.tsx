'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { batterySaysOff, detectCapability, runtimeGuardDisabled } from '@/lib/three-capability';
import { CHARACTER, CHARACTER_IS_PLACEHOLDER, CHARACTER_MODEL_URL, DEFAULT_CAPTION, STORAGE } from './character-config';
import { PausePlayButton } from './pause-play-button';
import { useFrameloopPolicy } from '@/hooks/use-frameloop-policy';
import styles from './character-stage.module.css';

// The 3D scene (three + React Three Fiber) is a separate chunk that is requested only after the
// page has loaded, the browser is idle, the stage is on screen, the device passes the capability
// check and the visitor has interacted with the page. It is never referenced by the initial HTML.
const CharacterCanvas = dynamic(() => import('./character-canvas').then((m) => m.CharacterCanvas), { ssr: false });

export type StageMode = 'pending' | 'full' | 'reduced' | 'none' | 'error';

function readPaused(): boolean {
  try {
    return window.localStorage.getItem(STORAGE.paused) === '1';
  } catch {
    return false;
  }
}

/**
 * Figure that hosts the character. The server-rendered poster (passed as children) is always in the
 * DOM; the canvas fades in over it when ready. `data-3d` reports the state: pending | full |
 * reduced | none | error.
 */
export function CharacterStage({
  size = 'hero',
  caption = DEFAULT_CAPTION,
  children,
}: {
  size?: 'hero' | 'host';
  caption?: string;
  /** The poster (server component). */
  children: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<StageMode>('pending');
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [perfGuard, setPerfGuard] = useState(true);

  const deactivateRef = useRef<(next: StageMode) => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    let idleHandle: number | undefined;
    let timeoutHandle: number | undefined;
    let observer: IntersectionObserver | undefined;

    // Last gate: a capable device still waits for the visitor's first interaction (pointer, key,
    // touch or scroll) before the 3D code is requested. Parsing three.js is a long main-thread task;
    // doing it only once the visitor is engaged keeps the page's load phase free of it (measured:
    // total blocking time 544 ms -> see DECISIONS.md DV-16) and costs nothing for anyone who leaves.
    // Listeners are armed at once, so an interaction that happens while the page is still loading counts.
    const INTERACTION_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'] as const;
    let interacted = false;
    let pending: (() => void) | null = null;
    const schedule = (run: () => void) => {
      if (typeof window.requestIdleCallback === 'function') idleHandle = window.requestIdleCallback(run, { timeout: 1000 });
      else timeoutHandle = window.setTimeout(run, 100);
    };
    const removeInteractionListeners = () => INTERACTION_EVENTS.forEach((type) => window.removeEventListener(type, onFirst));
    function onFirst() {
      removeInteractionListeners();
      interacted = true;
      if (pending && !cancelled) schedule(pending);
    }
    INTERACTION_EVENTS.forEach((type) => window.addEventListener(type, onFirst, { passive: true }));
    const afterInteraction = (run: () => void) => {
      if (interacted) schedule(run);
      else pending = run;
    };
    const decide = () => {
      if (cancelled) return;
      const capability = detectCapability();
      setPaused(readPaused());
      setPerfGuard(!runtimeGuardDisabled());
      if (capability === 'none') {
        setMode('none');
        return;
      }
      afterInteraction(() => {
        if (cancelled) return;
        setMode(capability);
        void batterySaysOff().then((off) => {
          if (off && !cancelled) deactivateRef.current('none');
        });
      });
    };
    const whenVisible = () => {
      if (cancelled) return;
      const el = boxRef.current;
      if (!el || typeof IntersectionObserver === 'undefined') return decide();
      observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer?.disconnect();
          decide();
        }
      });
      observer.observe(el);
    };
    const whenIdle = () => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') idleHandle = window.requestIdleCallback(whenVisible, { timeout: 2000 });
      else timeoutHandle = window.setTimeout(whenVisible, 200);
    };
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('load', whenIdle);
      if (idleHandle !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle);
      if (timeoutHandle !== undefined) window.clearTimeout(timeoutHandle);
      observer?.disconnect();
      removeInteractionListeners();
    };
  }, []);

  const active = mode === 'full' || mode === 'reduced';
  const frameloop = useFrameloopPolicy({
    containerRef: boxRef,
    paused,
    idleAfterMs: mode === 'reduced' ? CHARACTER.idleAfterMs.reduced : CHARACTER.idleAfterMs.full,
  });

  const togglePaused = useCallback(() => {
    setPaused((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(STORAGE.paused, next ? '1' : '0');
      } catch {
        /* storage unavailable: the choice lasts for this page only */
      }
      return next;
    });
  }, []);
  const onReady = useCallback(() => setReady(true), []);
  // Switching the character off removes the pause button. If that button has keyboard focus, focus
  // moves to the stage itself instead of being lost.
  const deactivate = useCallback((next: StageMode) => {
    const hadFocus = Boolean(controlsRef.current?.contains(document.activeElement));
    setReady(false);
    setMode(next);
    if (hadFocus) requestAnimationFrame(() => boxRef.current?.focus());
  }, []);
  useEffect(() => {
    deactivateRef.current = deactivate;
  }, [deactivate]);
  const onError = useCallback(() => deactivate('error'), [deactivate]);
  const onSlow = useCallback(() => deactivate('none'), [deactivate]);

  return (
    <figure
      className={`${styles.stage} ${size === 'host' ? styles.host : styles.hero}`}
      data-3d={mode}
      data-frameloop={active ? frameloop : undefined}
      data-canvas-ready={active && ready ? '' : undefined}
      data-placeholder={CHARACTER_IS_PLACEHOLDER ? 'true' : undefined}
    >
      <div ref={boxRef} className={styles.box} tabIndex={-1}>
        {children}
        {active ? (
          <div className={styles.canvas}>
            <CharacterCanvas
              url={CHARACTER_MODEL_URL}
              quality={mode === 'reduced' ? 'reduced' : 'full'}
              frameloop={frameloop}
              perfGuard={perfGuard}
              onReady={onReady}
              onError={onError}
              onSlow={onSlow}
            />
          </div>
        ) : null}
      </div>
      <figcaption className="visually-hidden">{caption}</figcaption>
      <div ref={controlsRef} className={styles.controls}>{active ? <PausePlayButton paused={paused} onToggle={togglePaused} /> : null}</div>
    </figure>
  );
}
