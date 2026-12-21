'use client';

import { useEffect, useRef } from 'react';
import { sceneBus, type SceneData } from './scene-bus';

/**
 * One fixed, full-viewport WebGL layer behind the page content (z-0), with a static grain layer
 * over it. Three.js loads in its own chunk after hydration, so the form is usable first.
 * Without WebGL the stages keep their SVG.
 */
export function SceneCanvas({ data }: { data: SceneData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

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
        const canvas = canvasRef.current;
        const overlay = overlayRef.current;
        if (disposed || !canvas || !overlay) return;
        try {
          dispose = createKeyScene({ canvas, overlay, data, reducedMotion, compact }).dispose;
        } catch {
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
  }, [data]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <canvas ref={canvasRef} className="block size-full" />
      {/* Film grain over the scene and the page background; cards sit above it, so text contrast is unchanged. */}
      <div className="grain absolute inset-0" />
      <div ref={overlayRef} className="absolute inset-0 overflow-hidden" />
    </div>
  );
}
