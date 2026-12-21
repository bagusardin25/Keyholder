'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
import { sceneBus } from './scene/scene-bus';
import { SceneStage } from './scene/scene-stage';

export interface StoryChapter {
  id: string;
  kicker: string;
  title: string;
  body: ReactNode;
  /** What this read found in the example contract. */
  example: ReactNode;
}

const DESKTOP = '(min-width: 1024px)';
const pad = (n: number) => String(n).padStart(2, '0');
const getChapter = () => sceneBus.chapter;
const getServerChapter = () => 1;

/**
 * "How Keyholder reads a contract" as a scroll story: the text scrolls along a gold progress
 * rail while the key scene stays pinned beside it, shifting camera pose and 3D facts per read.
 * Desktop: text left with vertical rail, sticky stage right with safe top-header clearance.
 * Phones: stage sticks under the header and read cards pass smoothly over it.
 */
export function ScrollStory({
  id,
  heading,
  chapters,
  caption,
  fallback,
}: {
  id?: string;
  heading: ReactNode;
  chapters: StoryChapter[];
  caption: string;
  fallback: ReactNode;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackFillRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const chapter = useSyncExternalStore(sceneBus.subscribe, getChapter, getServerChapter);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    gsap.registerPlugin(ScrollTrigger);
    const desktop = window.matchMedia(DESKTOP);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 62%',
        end: 'bottom 25%',
        onToggle: (self) => sceneBus.setStageOn('story', self.isActive),
        onUpdate: (self) => {
          sceneBus.storyProgress = self.progress;
          if (trackFillRef.current) {
            trackFillRef.current.style.transform = `scaleY(${self.progress.toFixed(4)})`;
          }
        },
      });
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          /* Switch right as each card crosses the natural reading centerline — zero lag or dead gap. */
          start: () => (desktop.matches ? 'top 54%' : 'top 58%'),
          end: () => (desktop.matches ? 'bottom 54%' : 'bottom 58%'),
          invalidateOnRefresh: true,
          onToggle: (self) => {
            if (self.isActive) sceneBus.setChapter(i + 1);
          },
        });
      });
    }, section);
    return () => {
      ctx.revert();
      sceneBus.storyProgress = 0;
      sceneBus.setStageOn('story', false);
    };
  }, []);

  const jump = (i: number) => {
    const el = itemRefs.current[i];
    if (!el) return;
    const offset = -window.innerHeight * (window.matchMedia(DESKTOP).matches ? 0.24 : 0.48);
    if (sceneBus.scrollTo) sceneBus.scrollTo(el, offset);
    else {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY + offset,
        behavior: reduce ? 'auto' : 'smooth',
      });
    }
  };

  /* Clamp display to Read 01–03 while inside the story section so the HUD never drops to an empty limbo. */
  const storyIdx = chapter >= 1 && chapter <= chapters.length ? chapter : 1;
  const current = chapters[storyIdx - 1] ?? chapters[0];

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby="how-title"
      className="section-rule mt-20 scroll-mt-16 border-t border-line pt-12"
    >
      {heading}
      <div className="mt-6 grid grid-cols-1 lg:mt-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-12 lg:pb-14">
        <div className="pointer-events-none relative z-10 col-start-1 row-start-1 pt-[48svh] lg:pl-7 lg:pt-0">
          {/* Vertical scroll progress track beside the 3 read cards (desktop, HAPE / Fleek inspired). */}
          <div aria-hidden="true" className="absolute bottom-16 left-2 top-16 hidden w-px bg-line lg:block">
            <span
              ref={trackFillRef}
              className="block size-full origin-top scale-y-0 bg-linear-to-b from-accent/60 via-accent to-accent shadow-[0_0_8px_var(--color-accent)]"
            />
          </div>
          <ol className="flex flex-col gap-6 lg:gap-0">
            {chapters.map((c, i) => {
              const on = storyIdx === i + 1;
              return (
                <li
                  key={c.id}
                  ref={(el) => {
                    itemRefs.current[i] = el;
                  }}
                  className="relative flex min-h-[80svh] items-start lg:min-h-[64vh] lg:items-center"
                >
                  {/* Active node marker along the left vertical rail. */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-7 top-1/2 hidden -translate-x-[calc(50%-8.5px)] -translate-y-1/2 rounded-full transition-all duration-300 lg:block ${
                      on
                        ? 'size-2.5 bg-accent shadow-[0_0_12px_var(--color-accent)]'
                        : 'size-1.5 bg-line-strong'
                    }`}
                  />
                  <article
                    className={`pointer-events-auto w-full rounded-card bg-surface/88 p-5 ring-1 ring-line backdrop-blur-md transition-opacity duration-300 lg:rounded-none lg:bg-transparent lg:p-0 lg:ring-0 lg:backdrop-blur-none ${
                      on ? 'lg:opacity-100' : 'lg:opacity-75'
                    }`}
                  >
                    <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.08em]">
                      <span
                        className={`rounded-[4px] px-1.5 py-0.5 font-semibold transition-colors duration-300 ${
                          on ? 'bg-cta text-on-cta' : 'bg-raised text-ink-2 ring-1 ring-inset ring-line'
                        }`}
                      >
                        Read {pad(i + 1)}
                      </span>
                      <span className="text-ink-2">{c.kicker}</span>
                    </p>
                    <h3 className="mt-3 font-display text-[26px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[34px]">
                      {c.title}
                    </h3>
                    <div className="mt-3 max-w-[52ch] text-[15px] text-ink-2">{c.body}</div>
                    <div
                      className={`mt-4 max-w-[56ch] rounded-[8px] bg-paper/75 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-2 ring-1 ring-inset transition-colors duration-300 ${
                        on ? 'ring-accent/35' : 'ring-line'
                      }`}
                    >
                      {c.example}
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="col-start-1 row-start-1 lg:col-start-2">
          {/* Safe sticky clearance below the 56px SiteHeader so HUD chips never clip under the navbar. */}
          <div className="sticky top-[68px] h-[calc(100svh-5rem)] lg:top-[84px] lg:h-[min(560px,calc(100vh-124px))]">
            <SceneStage id="story" className="viewfinder h-[56%] w-full lg:h-full" fallback={fallback}>
              <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3.5 lg:p-4">
                <p
                  aria-hidden="true"
                  className="flex min-w-0 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em]"
                >
                  <span className="shrink-0 rounded-[4px] bg-cta px-1.5 py-0.5 font-semibold text-on-cta">
                    Read {pad(storyIdx)} / {pad(chapters.length)}
                  </span>
                  <span className="truncate text-ink-2">{current?.kicker}</span>
                </p>
                <nav aria-label="Jump to a read" className="flex shrink-0 items-center">
                  {chapters.map((c, i) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => jump(i)}
                      aria-label={`Read ${i + 1}: ${c.title}`}
                      aria-current={storyIdx === i + 1 ? 'step' : undefined}
                      className="grid size-6 cursor-pointer place-items-center rounded-full"
                    >
                      <span
                        className={`block rounded-full transition-all duration-300 ${
                          storyIdx === i + 1
                            ? 'size-2 bg-accent shadow-[0_0_10px_var(--color-accent)]'
                            : 'size-1.5 bg-ink-3 hover:bg-ink-2'
                        }`}
                      />
                    </button>
                  ))}
                </nav>
              </div>
              <p className="absolute inset-x-3 bottom-0 hidden p-3 text-center font-mono text-[11px] text-ink-3 sm:block lg:p-3.5">
                {caption}
              </p>
            </SceneStage>
          </div>
        </div>
      </div>
    </section>
  );
}
