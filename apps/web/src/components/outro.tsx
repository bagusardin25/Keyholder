'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { sceneBus } from './scene/scene-bus';
import { SceneStage } from './scene/scene-stage';

/** The closing stage: the key scene pulls back into its wide astrolabe finale once a quarter of it is on screen. */
export function OutroStage({ className = '', fallback }: { className?: string; fallback?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) =>
        sceneBus.setStageOn(
          'outro',
          entries.some((e) => e.isIntersecting),
        ),
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      sceneBus.setStageOn('outro', false);
    };
  }, []);

  return (
    <div ref={ref}>
      <SceneStage id="outro" className={`viewfinder ${className}`} fallback={fallback}>
        <p
          aria-hidden="true"
          className="stage-drag-hint pointer-events-none absolute bottom-2.5 right-3 hidden font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-3 transition-opacity duration-300 sm:block"
        >
          drag to orbit
        </p>
      </SceneStage>
    </div>
  );
}

/** Goes back to the Inspect form at the top of the page and puts the cursor in the contract ID field. */
export function InspectJump({
  targetId,
  className = '',
  children,
}: {
  targetId: string;
  className?: string;
  children: ReactNode;
}) {
  const go = () => {
    const section = document.getElementById(targetId);
    if (!section) return;
    section.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    if (sceneBus.scrollTo) sceneBus.scrollTo(section, -76);
    else {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    }
  };
  return (
    <button type="button" onClick={go} className={className}>
      {children}
    </button>
  );
}
