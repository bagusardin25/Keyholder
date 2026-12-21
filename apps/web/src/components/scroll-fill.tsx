'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef } from 'react';

export interface FillPart {
  text: string;
  accent?: boolean;
}

/**
 * A statement that fills in word by word as it crosses the viewport. The text is ordinary
 * text: fully lit without JavaScript and with reduced motion, and never dimmer than 3:1.
 */
export function ScrollFill({
  parts,
  className = '',
  start = 'top 82%',
  end = 'bottom 58%',
}: {
  parts: FillPart[];
  className?: string;
  start?: string;
  end?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const words = Array.from(el.querySelectorAll<HTMLElement>('[data-w]'));
    let lit = words.length;
    const paint = (progress: number) => {
      const n = Math.round(progress * words.length);
      if (n === lit) return;
      for (let i = Math.min(n, lit); i < Math.max(n, lit); i++) words[i]!.toggleAttribute('data-off', i >= n);
      lit = n;
    };
    const st = ScrollTrigger.create({
      trigger: el,
      start,
      end,
      onUpdate: (self) => paint(self.progress),
      onRefresh: (self) => paint(self.progress),
    });
    paint(st.progress);
    return () => {
      st.kill();
      paint(1);
    };
  }, [start, end]);

  return (
    <span ref={ref} className={`scroll-fill ${className}`}>
      {parts.map((part, p) =>
        part.text.split(' ').map((word, i) => (
          <span key={`${p}-${i}`}>
            <span data-w="" data-accent={part.accent ? '' : undefined}>
              {word}
            </span>{' '}
          </span>
        )),
      )}
    </span>
  );
}
