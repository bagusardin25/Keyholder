'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Dot, dotAt, draw, layout, type MapLayout } from '@/lib/contract-map';
import { ledger } from '@/lib/format';
import { type MapData, type Tone, type Verdict, verdictFrom } from '@/lib/verdict';
import { ContractForm } from './contract-form';
import { VerdictBand } from './verdict-band';

interface ContractDot extends Dot {
  id: string;
  name: string;
  by: string;
  ledger: number;
  verdict: Verdict;
}

const LEGEND: { tone: Tone; label: string; dot: string }[] = [
  { tone: 'hot', label: 'need only one key', dot: 'bg-hot' },
  { tone: 'mid', label: 'need more keys, or a wait', dot: 'bg-white/62' },
  { tone: 'off', label: 'can’t change', dot: 'border-2 border-white/60' },
];

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The first screen and the answer below it: pick a contract on the map, read who holds its key. */
export function HomeInspect({
  data,
  examples,
}: {
  data: MapData;
  examples: { id: string; label: string }[];
}) {
  const dots = useMemo(
    () =>
      data.rows.map(([id, name, domain, answer, signer, fn, at]): ContractDot => {
        const a = data.answers[answer]!;
        const verdict = verdictFrom(a, name, data.fns[fn], data.signers[signer]);
        return {
          id,
          name,
          domain: data.domains[domain]!,
          by: a.by,
          ledger: at,
          verdict,
          tone: verdict.tone,
          x: 0,
          y: 0,
        };
      }),
    [data],
  );
  const find = (id: string) => dots.find((d) => d.id === id);
  const [picked, setPicked] = useState<ContractDot | null>(null);
  const [over, setOver] = useState<ContractDot | null>(null);
  const [only, setOnly] = useState<Tone | null>(null);
  const shown = picked ?? find(examples[0]!.id) ?? dots[0]!;

  const heroRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLayout | null>(null);
  const progress = useRef(0);
  const paint = useRef(() => {});

  // Re-made on every render, so it always sees the current pointer, choice and filter.
  paint.current = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !mapRef.current) return;
    draw(ctx, mapRef.current, {
      progress: progress.current,
      only,
      marked: [over, picked],
      font: getComputedStyle(canvas).fontFamily,
    });
  };

  // Repaint when what the map shows has changed.
  useEffect(() => paint.current(), [over, picked, only]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = heroRef.current;
    const title = titleRef.current;
    if (!canvas || !hero || !title) return;
    let frame = 0;

    const measure = () => {
      const box = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = box.width * dpr;
      canvas.height = box.height * dpr;
      canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bottom = title.getBoundingClientRect().top - box.top - 6;
      mapRef.current = layout(dots, box.width, box.height, 76, bottom);
      paint.current();
    };
    const ro = new ResizeObserver(measure);
    // The block below the map grows when the form shows an error, which moves the title up.
    ro.observe(hero);
    if (title.parentElement) ro.observe(title.parentElement);

    if (calm()) progress.current = 1;
    else {
      let start = 0;
      const step = (now: number) => {
        start ||= now;
        progress.current = Math.min(1, (now - start) / 800);
        paint.current();
        if (progress.current < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [dots]);

  function pick(dot: ContractDot | null | undefined) {
    if (!dot) return;
    setPicked(dot);
    answerRef.current?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  }
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    return mapRef.current
      ? (dotAt(mapRef.current, e.clientX - box.left, e.clientY - box.top) as ContractDot | null)
      : null;
  };

  return (
    <>
      <section
        ref={heroRef}
        data-tone="blue"
        aria-label="Inspect a contract"
        className="band band-head relative flex h-svh min-h-[660px] flex-col justify-end overflow-hidden"
      >
        {/* The same contracts are listed as text on the Report page. */}
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Map of ${dots.length} contracts, one dot each, grouped by project`}
          className={`absolute inset-0 size-full touch-pan-y ${over ? 'cursor-pointer' : ''}`}
          onPointerMove={(e) => setOver(at(e))}
          onPointerLeave={() => setOver(null)}
          onClick={(e) => pick(at(e))}
        />
        <div className="pad pointer-events-none relative pb-[26px]">
          <h1 ref={titleRef} className="display type-hero">
            Who holds the key?
          </h1>
          <div className="pointer-events-auto mt-[clamp(18px,2.6vh,30px)]">
            <ContractForm />
          </div>
          <div className="pointer-events-auto mt-4 flex flex-wrap items-center gap-x-7 gap-y-1">
            {LEGEND.map((l) => (
              <button
                key={l.tone}
                type="button"
                aria-pressed={only === l.tone}
                onClick={() => setOnly(only === l.tone ? null : l.tone)}
                className="flex cursor-pointer items-center gap-2.5 py-1 font-medium decoration-2 underline-offset-[6px] hover:underline aria-pressed:underline"
              >
                <span aria-hidden="true" className={`size-[15px] shrink-0 rounded-full ${l.dot}`} />
                <span>
                  <b>{dots.filter((d) => d.tone === l.tone).length}</b> {l.label}
                </span>
              </button>
            ))}
            <p className="flex flex-wrap items-baseline gap-x-5 md:ml-auto">
              Try
              {examples.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => pick(find(x.id))}
                  className="link cursor-pointer py-1 font-semibold"
                >
                  {x.label}
                </button>
              ))}
            </p>
          </div>
        </div>
        {over && mapRef.current && <Tip dot={over} map={mapRef.current} />}
      </section>
      <div ref={answerRef} aria-live="polite">
        <VerdictBand
          verdict={shown.verdict}
          className="min-h-[92svh]"
          asOf={`Ledger ${ledger(shown.ledger)}`}
          action={
            <Link prefetch={false} className="link-strong text-[19px]" href={`/contract/mainnet/${shown.id}`}>
              Full report
            </Link>
          }
        />
      </div>
    </>
  );
}

/** Name and answer of the contract under the pointer, kept inside the window. */
function Tip({ dot, map }: { dot: ContractDot; map: MapLayout }) {
  const above = dot.y > 150;
  const side = dot.x < 170 ? '0%' : dot.x > map.width - 170 ? '-100%' : '-50%';
  const shift = side === '0%' ? -14 : side === '-100%' ? 14 : 0;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 max-w-[320px] rounded-[14px] bg-white px-4 py-2.5 text-night"
      style={{
        transform: `translate(${dot.x + shift}px, ${above ? dot.y - map.unit - 8 : dot.y + map.unit + 8}px) translate(${side}, ${above ? '-100%' : '0'})`,
      }}
    >
      <p className="truncate font-bold">{dot.name}</p>
      <p className="text-[15px]">
        {dot.domain}, {dot.by}
      </p>
    </div>
  );
}
