'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef, useState } from 'react';
import { sceneBus } from './scene/scene-bus';

export interface RailSection {
  /** `id` of the section element on the page. */
  id: string;
  label: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Sticky header (56px) plus a little air. */
const HEADER_OFFSET = -76;

/**
 * Wayfinding for the long home page: a gold line under the header that grows with scroll, and
 * (from 1280px) a rail of section ticks on the right edge plus the current section's name on the
 * left edge. Each tick is a link to its section; its label shows on hover and focus.
 */
export function PageRail({ sections }: { sections: RailSection[] }) {
  const [active, setActive] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const key = sections.map((s) => s.id).join(' ');

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ids = key.split(' ');
    const triggers = ids.flatMap((id, i) => {
      const el = document.getElementById(id);
      if (!el) return [];
      return [
        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => {
            if (self.isActive) setActive(i);
          },
        }),
      ];
    });
    const draw = (p: number) => {
      if (barRef.current) barRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
    };
    const progress = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => draw(self.progress),
      onRefresh: (self) => draw(self.progress),
    });
    draw(progress.progress);
    return () => {
      progress.kill();
      for (const t of triggers) t.kill();
    };
  }, [key]);

  const jump = (e: React.MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    if (sceneBus.scrollTo) sceneBus.scrollTo(el, HEADER_OFFSET);
    else {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY + HEADER_OFFSET,
        behavior: reduce ? 'auto' : 'smooth',
      });
    }
    history.replaceState(null, '', `#${id}`);
  };

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-14 z-40 h-px">
        <div ref={barRef} className="h-full origin-left scale-x-0 bg-accent/80" />
      </div>
      <nav aria-label="On this page" className="fixed right-2 top-1/2 z-30 hidden -translate-y-1/2 xl:block">
        <ol className="flex flex-col items-end">
          {sections.map((s, i) => {
            const on = i === active;
            return (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={(e) => jump(e, s.id)}
                  aria-current={on ? 'location' : undefined}
                  className="group relative flex size-7 items-center justify-end rounded-[4px] pr-1"
                >
                  <span
                    className={`pointer-events-none absolute right-full top-1/2 mr-1 -translate-y-1/2 whitespace-nowrap rounded-[4px] bg-paper px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em] opacity-0 ring-1 ring-line transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 ${
                      on ? 'text-ink' : 'text-ink-2'
                    }`}
                  >
                    <span className={on ? 'text-accent' : ''}>{pad(i + 1)}</span> · {s.label}
                  </span>
                  <span
                    className={`block h-px transition-all duration-300 ${
                      on
                        ? 'w-5 bg-accent shadow-[0_0_8px_var(--color-accent)]'
                        : 'w-2.5 bg-line-strong group-hover:w-4 group-hover:bg-ink-2'
                    }`}
                  />
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
      {/* The same "you are here" as aria-current above, set vertically on the left edge. */}
      <p
        aria-hidden="true"
        className="pointer-events-none fixed left-3 top-1/2 z-30 hidden -translate-y-1/2 rotate-180 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-3 [writing-mode:vertical-rl] xl:block"
      >
        <span className="text-accent">{pad(active + 1)}</span> / {pad(sections.length)} ·{' '}
        {sections[active]?.label}
      </p>
    </>
  );
}
