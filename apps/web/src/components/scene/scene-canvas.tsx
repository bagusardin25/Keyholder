'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { currentTheme, onThemeChange } from '@/lib/theme';
import { type SceneData, sceneBus } from './scene-bus';

/**
 * One fixed, full-viewport WebGL layer behind the page content (z-0), with a static grain layer
 * over it. Three.js loads in its own chunk after hydration, so the form is usable first.
 * Without WebGL the stages keep their SVG. A change of theme builds the scene again with that
 * theme's colours; the SVG covers the moment in between.
 */
export function SceneCanvas({ data }: { data: SceneData }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const theme = useSyncExternalStore(onThemeChange, currentTheme, () => 'dark' as const);

  useEffect(() => {
    let disposed = false;
    let dispose: (() => void) | undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact = window.matchMedia('(max-width: 767px)').matches;

    const onPointer = (e: PointerEvent) => {
      sceneBus.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      sceneBus.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const parallax = !reducedMotion && window.matchMedia('(pointer: fine)').matches;
    if (parallax) window.addEventListener('pointermove', onPointer, { passive: true });

    // No WebGL: keep the SVG fallbacks and skip downloading Three.js at all.
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') ?? probe.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (!gl) {
      sceneBus.setStatus('failed');
      return () => {
        if (parallax) window.removeEventListener('pointermove', onPointer);
      };
    }

    import('./key-scene')
      .then(({ createKeyScene }) => {
        const host = hostRef.current;
        const overlay = overlayRef.current;
        if (disposed || !host || !overlay) return;
        // A fresh canvas every time: disposing a scene drops its WebGL context, and a canvas cannot get a new one.
        const canvas = document.createElement('canvas');
        canvas.className = 'block size-full';
        host.appendChild(canvas);
        try {
          const created = createKeyScene({ canvas, overlay, data, reducedMotion, compact, theme });
          dispose = () => {
            created.dispose();
            canvas.remove();
          };
        } catch {
          canvas.remove();
          sceneBus.setStatus('failed');
        }
      })
      .catch(() => sceneBus.setStatus('failed'));

    return () => {
      disposed = true;
      if (parallax) window.removeEventListener('pointermove', onPointer);
      sceneBus.pointer.x = 0;
      sceneBus.pointer.y = 0;
      dispose?.();
    };
  }, [data, theme]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <div ref={hostRef} className="size-full" />
      {/* Film grain over the scene and the page background; cards sit above it, so text contrast is unchanged. */}
      <div className="grain absolute inset-0" />
      <div ref={overlayRef} className="absolute inset-0 overflow-hidden" />
    </div>
  );
}
