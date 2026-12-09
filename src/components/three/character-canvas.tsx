'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, type ReactNode } from 'react';
import { setConsoleFunction } from 'three';
import type { Frameloop } from '@/hooks/use-frameloop-policy';
import { CHARACTER } from './character-config';
import { CharacterModel } from './character-model';

/** Marker the bundle-budget script looks for to identify the lazy 3D chunk (budget B7). Lives only in this lazily loaded module. */
export const CHUNK_MARKER = '__MATANGI_3D_CHUNK__';

// React Three Fiber 9.8 still creates a THREE.Clock, which three r183+ reports as deprecated on every
// page load. That one notice is not actionable here, so it is dropped; every other three.js message
// is passed through to the console unchanged.
setConsoleFunction((type, message, ...params) => {
  if (type === 'warn' && message.includes('Clock: This module has been deprecated')) return;
  console[type](message, ...params);
});

/** Keeps the poster when anything in the 3D tree throws (model fetch, WebGL, shader compile). */
class CanvasErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[matangi] 3D character disabled, showing the poster instead.', error instanceof Error ? error.message : error);
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function ContextLossWatcher({ canvas, onError }: { canvas: HTMLCanvasElement; onError: () => void }) {
  useEffect(() => {
    const onLost = (event: Event) => {
      event.preventDefault();
      console.warn('[matangi] WebGL context lost, showing the poster instead.');
      onError();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    return () => canvas.removeEventListener('webglcontextlost', onLost);
  }, [canvas, onError]);
  return null;
}

/**
 * React Three Fiber scene for the character. Loaded lazily by CharacterStage (never in the initial
 * HTML). Decorative: the canvas is hidden from assistive technology and not focusable.
 */
export function CharacterCanvas({
  url,
  quality,
  frameloop,
  perfGuard,
  onReady,
  onError,
  onSlow,
}: {
  url: string;
  quality: 'full' | 'reduced';
  frameloop: Frameloop;
  perfGuard: boolean;
  onReady: () => void;
  onError: () => void;
  onSlow: () => void;
}) {
  return (
    <CanvasErrorBoundary onError={onError}>
      <Canvas
        data-chunk={CHUNK_MARKER}
        aria-hidden="true"
        tabIndex={-1}
        role="presentation"
        frameloop={frameloop}
        dpr={CHARACTER.dpr[quality]}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        camera={{ fov: CHARACTER.camera.fov, position: CHARACTER.camera.position, near: 0.1, far: 30 }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(...CHARACTER.camera.target);
          gl.domElement.setAttribute('aria-hidden', 'true');
          gl.domElement.tabIndex = -1;
        }}
      >
        {/* Two lights, no shadows, no environment map (plan/07 §A3). Intensities are tuned so the head
            reads as the accent colour under the default tone mapping. */}
        <hemisphereLight args={['#FFFFFF', '#C7D0DC', 2.6]} />
        <directionalLight position={[-2.5, 3.5, 4]} intensity={2.4} />
        <Suspense fallback={null}>
          <CharacterModel url={url} quality={quality} perfGuard={perfGuard} onReady={onReady} onSlow={onSlow} />
        </Suspense>
        <ContextLoss onError={onError} />
      </Canvas>
    </CanvasErrorBoundary>
  );
}


function ContextLoss({ onError }: { onError: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  return <ContextLossWatcher canvas={canvas} onError={onError} />;
}
