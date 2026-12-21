'use client';

import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { type StageId, sceneBus } from './scene-bus';

const getStatus = () => sceneBus.status;
const getServerStatus = () => 'idle' as const;
const getPreview = () => sceneBus.preview;
const getServerPreview = () => null;
const getInteracted = () => sceneBus.drag.interacted;
const getServerInteracted = () => false;

/**
 * A box in the page layout that the key scene fits itself into. Dragging turns the scene
 * (horizontal everywhere; vertical tilt on mouse pointers, while vertical touch swipes keep
 * scrolling via touch-action: pan-y). `fallback` (an SVG) shows until the scene has drawn,
 * and stays if WebGL is unavailable.
 */
export function SceneStage({
  id,
  className = '',
  fallback,
  children,
}: {
  id: StageId;
  /** Add `viewfinder` (optionally behind a breakpoint) for corner brackets around the stage. */
  className?: string;
  fallback?: ReactNode;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const status = useSyncExternalStore(sceneBus.subscribe, getStatus, getServerStatus);
  const preview = useSyncExternalStore(sceneBus.subscribe, getPreview, getServerPreview);
  const interacted = useSyncExternalStore(sceneBus.subscribe, getInteracted, getServerInteracted);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const unregister = sceneBus.registerStage(id, el);
    let pointerId = -1;
    let pointerType = '';
    let lastX = 0;
    let lastY = 0;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest('button, a')) return;
      pointerId = e.pointerId;
      pointerType = e.pointerType;
      lastX = e.clientX;
      lastY = e.clientY;
      setDragging(true);
      sceneBus.setDragActive(true);
      el.setPointerCapture(pointerId);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      sceneBus.drag.dx += e.clientX - lastX;
      if (pointerType === 'mouse') sceneBus.drag.dy += e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointerId = -1;
      setDragging(false);
      sceneBus.setDragActive(false);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      unregister();
      if (pointerId !== -1) sceneBus.setDragActive(false);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [id]);

  const ready = status === 'ready';
  const engaged = dragging || (id === 'hero' && preview !== null);
  return (
    <div
      ref={ref}
      data-scene-stage={id}
      data-engaged={engaged ? 'true' : undefined}
      data-interacted={interacted ? 'true' : undefined}
      className={`relative touch-pan-y select-none ${ready ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
    >
      {fallback && (
        <div
          aria-hidden="true"
          className={`size-full transition-opacity duration-700 ${ready ? 'opacity-0' : 'opacity-100'}`}
        >
          {fallback}
        </div>
      )}
      {children}
    </div>
  );
}
