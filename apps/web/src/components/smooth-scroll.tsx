'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import 'lenis/dist/lenis.css';
import { sceneBus } from './scene/scene-bus';

/**
 * Lenis smooth scrolling for the home page's scroll story, driven by GSAP's ticker so
 * ScrollTrigger and the key scene read the same scroll position each frame.
 * Off when the visitor prefers reduced motion; tool pages keep native scrolling.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ autoRaf: false, allowNestedScroll: true, lerp: 0.12 });
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf, false, true);
    gsap.ticker.lagSmoothing(0);
    sceneBus.scrollTo = (el, offset) => {
      // A focus scroll may have just moved the page without Lenis seeing the event yet: sync first.
      lenis.scrollTo(window.scrollY, { immediate: true });
      lenis.scrollTo(el.getBoundingClientRect().top + window.scrollY + offset);
    };
    return () => {
      sceneBus.scrollTo = null;
      gsap.ticker.remove(raf);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);
  return null;
}
