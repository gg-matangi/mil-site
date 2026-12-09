'use client';

import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import {
  AnimationMixer,
  Color,
  LoopOnce,
  LoopRepeat,
  MathUtils,
  type AnimationAction,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { boardStore } from '@/lib/board-store';
import { createFrameBudget } from '@/lib/three-capability';
import { CHARACTER, CLIPS, HEAD_MATERIAL, NODES, STORAGE, type ClipName } from './character-config';

type HookState = { clip: ClipName | null; headColor: string; frames: number; introPlayed: boolean };
declare global {
  interface Window {
    __matangi3d?: { getState: () => HookState & { frameloop: string } };
  }
}

const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

function introSeen(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE.introSeen) === '1';
  } catch {
    return false;
  }
}
function markIntroSeen() {
  try {
    window.sessionStorage.setItem(STORAGE.introSeen, '1');
  } catch {
    /* storage unavailable: the intro plays once per page load */
  }
}

/**
 * The character: meshopt-compressed .glb (decoder bundled, no external decoder files), five clips,
 * head look-at and tint. Per-frame values are read from the board store with getState() inside
 * useFrame: no subscription and no React state per frame. A store subscription only fires the
 * one-shot "reactToTile" clip. three.js objects (mixer, head, material) live in refs.
 */
export function CharacterModel({
  url,
  quality,
  perfGuard,
  onReady,
  onSlow,
}: {
  url: string;
  quality: 'full' | 'reduced';
  /** When true, a device that cannot keep up in the first 2 s switches the character off. */
  perfGuard: boolean;
  onReady: () => void;
  onSlow: () => void;
}) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const invalidate = useThree((state) => state.invalidate);

  const mixerRef = useRef<AnimationMixer | null>(null);
  const headRef = useRef<Object3D | null>(null);
  const headMaterialRef = useRef<MeshStandardMaterial | null>(null);
  const hook = useRef<HookState>({ clip: null, headColor: '', frames: 0, introPlayed: false });
  const look = useRef({ yaw: 0, pitch: 0, pointerX: 0, pointerY: 0, pointerActive: false });
  const tint = useRef({ target: new Color(), targetHex: '', applied: false });
  const budget = useRef<ReturnType<typeof createFrameBudget> | null>(null);
  const slowReported = useRef(false);
  const lastReact = useRef(0);
  const frameloopRef = useRef('always');

  // ---- rig lookup, mixer and clips --------------------------------------------------------------
  useEffect(() => {
    const scene = gltf.scene;
    headRef.current = scene.getObjectByName(NODES.head) ?? null;
    headMaterialRef.current = null;
    scene.traverse((obj: Object3D) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as Material;
      if (!Array.isArray(mat) && mat.name === HEAD_MATERIAL) headMaterialRef.current = mat as MeshStandardMaterial;
    });

    const mixer = new AnimationMixer(scene);
    mixerRef.current = mixer;
    const action = (name: ClipName): AnimationAction | null => {
      const clip = gltf.animations.find((c) => c.name === name);
      return clip ? mixer.clipAction(clip) : null;
    };
    const oneShot = (name: ClipName) => {
      const a = action(name);
      if (!a) return;
      a.reset().setLoop(LoopOnce, 1);
      a.clampWhenFinished = false;
      a.play();
      invalidate();
    };

    let cancelled = false;
    const timers: number[] = [];
    const idle = action(CLIPS.idle);
    const intro = action(CLIPS.intro);
    idle?.setLoop(LoopRepeat, Infinity);

    const onFinished = (event: { action: AnimationAction }) => {
      if (cancelled || event.action !== intro || !idle || !intro) return;
      idle.reset().play();
      intro.crossFadeTo(idle, CHARACTER.crossfadeSeconds, false);
      hook.current.clip = CLIPS.idle;
    };
    if (intro && idle && !introSeen()) {
      // Once per browser session: rise into frame, then crossfade into idle.
      hook.current.clip = CLIPS.intro;
      hook.current.introPlayed = true;
      markIntroSeen();
      intro.reset().setLoop(LoopOnce, 1);
      intro.clampWhenFinished = true;
      intro.play();
      mixer.addEventListener('finished', onFinished);
    } else if (idle) {
      idle.reset().play();
      hook.current.clip = CLIPS.idle;
    }

    const scheduleBlink = () => {
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          oneShot(CLIPS.blink);
          scheduleBlink();
        }, between(CHARACTER.blinkEveryMs)),
      );
    };
    scheduleBlink();
    const scheduleLookAround = () => {
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          if (boardStore.getState().activeTileId === null && !look.current.pointerActive) oneShot(CLIPS.lookAround);
          scheduleLookAround();
        }, between(CHARACTER.lookAroundEveryMs)),
      );
    };
    if (quality === 'full') scheduleLookAround();

    // One-shot reaction when a tile becomes active (hover, keyboard focus or touch press).
    const unsubscribe = boardStore.subscribe((state, prev) => {
      if (state.activations === prev.activations || state.activeTileId === null) return;
      const now = performance.now();
      if (now - lastReact.current < CHARACTER.reactDebounceMs) return;
      lastReact.current = now;
      oneShot(CLIPS.reactToTile);
    });

    onReady();
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      unsubscribe();
      mixer.removeEventListener('finished', onFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      // Free GPU resources when the stage unmounts (client-side navigation).
      scene.traverse((obj: Object3D) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const mat = mesh.material;
        (Array.isArray(mat) ? mat : [mat]).forEach((m) => m.dispose());
      });
    };
  }, [gltf, invalidate, onReady, quality]);

  // ---- pointer (page-wide, passive) -------------------------------------------------------------
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      look.current.pointerX = event.clientX;
      look.current.pointerY = event.clientY;
      look.current.pointerActive = true;
    };
    const onLeave = () => {
      look.current.pointerActive = false;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // ---- test hook (compiled out of production builds) --------------------------------------------
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_TEST_HOOKS !== '1') return;
    window.__matangi3d = { getState: () => ({ ...hook.current, frameloop: frameloopRef.current }) };
    return () => {
      delete window.__matangi3d;
    };
  }, []);

  // ---- per frame: mixer, then tint and look-at ---------------------------------------------------
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    hook.current.frames++;
    frameloopRef.current = state.frameloop;
    mixerRef.current?.update(dt);

    // Switch the character off on devices that cannot keep up (average > 50 ms over the first 2 s).
    if (perfGuard && !slowReported.current && state.frameloop === 'always') {
      budget.current ??= createFrameBudget({ windowMs: CHARACTER.slowWindowMs, slowFrameMs: CHARACTER.slowFrameMs });
      if (budget.current.sample(delta * 1000) === 'slow') {
        slowReported.current = true;
        onSlow();
      }
    }

    const board = boardStore.getState();

    // Tint: damp the head colour toward the active tile's deep hue (or the page default).
    const mat = headMaterialRef.current;
    if (mat) {
      if (tint.current.targetHex !== board.accent) {
        tint.current.targetHex = board.accent;
        tint.current.target.set(board.accent);
      }
      if (!tint.current.applied) {
        tint.current.applied = true;
        mat.color.copy(tint.current.target); // first frame: no fade from the colour stored in the file
      } else {
        mat.color.lerp(tint.current.target, 1 - Math.exp(-CHARACTER.tintLambda * dt));
      }
      if (process.env.NEXT_PUBLIC_TEST_HOOKS === '1') hook.current.headColor = `#${mat.color.getHexString()}`;
    }

    // Look-at: active tile centre first, otherwise the pointer; eases back to neutral without either.
    const head = headRef.current;
    if (head) {
      const rect = state.gl.domElement.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.32;
      let tx: number | null = null;
      let ty: number | null = null;
      if (board.activeTileRect) {
        tx = board.activeTileRect.x + board.activeTileRect.w / 2;
        ty = board.activeTileRect.y + board.activeTileRect.h / 2;
      } else if (look.current.pointerActive) {
        tx = look.current.pointerX;
        ty = look.current.pointerY;
      }
      let targetYaw = 0;
      let targetPitch = 0;
      if (tx !== null && ty !== null) {
        const reach = Math.max(window.innerWidth, 1) * 0.5;
        targetYaw = MathUtils.clamp(((tx - cx) / reach) * CHARACTER.maxYaw, -CHARACTER.maxYaw, CHARACTER.maxYaw);
        targetPitch = MathUtils.clamp(((ty - cy) / reach) * CHARACTER.maxPitch, -CHARACTER.maxPitch, CHARACTER.maxPitch);
      }
      look.current.yaw = MathUtils.damp(look.current.yaw, targetYaw, CHARACTER.lookAtLambda, dt);
      look.current.pitch = MathUtils.damp(look.current.pitch, targetPitch, CHARACTER.lookAtLambda, dt);
      // Blend: keep 30 % of the clip's own head rotation, add the look-at on top.
      head.rotation.y = head.rotation.y * CHARACTER.clipShare + look.current.yaw;
      head.rotation.x = head.rotation.x * CHARACTER.clipShare + look.current.pitch;
    }
  });

  return <primitive object={gltf.scene} />;
}
