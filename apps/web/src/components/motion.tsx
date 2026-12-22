'use client';

import { useEffect } from 'react';

/**
 * Entrances are plain CSS animations that run when an element appears (see "Motion" in globals.css).
 * This holds the ones below the window at their first frame and lets them go when the reader gets
 * there. Without JavaScript, or for readers who want less motion, nothing is ever held back.
 */
export function HoldUntilSeen() {
  useEffect(() => {
    const met = new WeakSet<Element>();
    const held = new Map<Element, Animation[]>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          for (const a of held.get(target) ?? []) a.play();
          held.delete(target);
          io.unobserve(target);
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    );

    const hold = (el: Element) => {
      if (met.has(el)) return;
      met.add(el);
      const box = el.getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0) return;
      const animations = el.getAnimations({ subtree: true });
      if (!animations.length) return;
      for (const a of animations) {
        a.pause();
        a.currentTime = 0;
      }
      held.set(el, animations);
      io.observe(el);
    };
    const scan = (root: Element) => {
      if (root.matches('[data-anim]')) hold(root);
      for (const el of root.querySelectorAll('[data-anim]')) hold(el);
    };

    scan(document.body);
    // New pages, streamed parts and a newly picked answer arrive later.
    const mo = new MutationObserver((changes) => {
      for (const c of changes) for (const n of c.addedNodes) if (n instanceof Element) scan(n);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
      for (const animations of held.values()) for (const a of animations) a.play();
    };
  }, []);
  return null;
}
