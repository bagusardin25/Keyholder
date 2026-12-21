'use client';

import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';
import { ledger } from '@/lib/format';
import type { HeroExample } from '@/lib/scene-data';
import { Identicon } from './identicon';
import { sceneBus } from './scene/scene-bus';

export interface ExampleChip {
  href: string;
  /** "can change" / "fixed code": the recorded answer, shown on the chip. */
  tag: string;
  warn: boolean;
  example: HeroExample;
}

const getPreview = () => sceneBus.preview;
const getServerPreview = () => null;
const getReady = () => sceneBus.status === 'ready';
const getServerReady = () => false;

/**
 * "Try a real mainnet contract" chips. Each one is a link to that contract's report; pointing at
 * or focusing one also turns the hero orbit and 3D key state into that contract's key holders
 * (it stays until another chip is picked). Without the 3D scene the chips are plain links.
 */
export function ExampleChips({ items, baseIndex }: { items: ExampleChip[]; baseIndex: number }) {
  const preview = useSyncExternalStore(sceneBus.subscribe, getPreview, getServerPreview);
  const ready = useSyncExternalStore(sceneBus.subscribe, getReady, getServerReady);
  const shown = preview ?? baseIndex;

  useEffect(() => () => sceneBus.setPreview(null, null), []);

  const show = (i: number) => {
    if (sceneBus.status !== 'ready') return;
    if (i === baseIndex) sceneBus.setPreview(null, null);
    else sceneBus.setPreview(i, items[i]!.example.set);
  };

  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {items.map((item, i) => {
        const active = ready && shown === i;
        return (
          <li key={item.example.contractId}>
            <Link
              href={item.href}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') show(i);
              }}
              onFocus={() => show(i)}
              className={`inline-flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-2.5 text-[13px] text-ink transition-all duration-200 hover:bg-raised ${
                active
                  ? 'border-accent/60 bg-raised shadow-[0_0_16px_-6px_var(--color-accent)]'
                  : 'border-line bg-surface hover:border-line-strong'
              }`}
            >
              <Identicon value={item.example.contractId} size={16} />
              {item.example.label}
              <span className={`font-mono text-[11px] ${item.warn ? 'text-warn' : 'text-ink-3'}`}>
                {item.tag}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Compact HUD telemetry readout inside the hero viewfinder corner, derived strictly from the
 * active example's recorded OrbitSet (no invented metrics).
 */
export function HeroStageHud({ examples, baseIndex }: { examples: HeroExample[]; baseIndex: number }) {
  const preview = useSyncExternalStore(sceneBus.subscribe, getPreview, getServerPreview);
  const ex = examples[preview ?? baseIndex] ?? examples[baseIndex];
  if (!ex) return null;

  const { set } = ex;
  const badge =
    set.holder === 'keys'
      ? set.total === 1
        ? '1 KEY'
        : `${set.required}/${set.total} KEYS`
      : set.holder === 'locked'
        ? 'LOCKED'
        : set.holder === 'contract'
          ? 'CONTRACT'
          : 'NO HOLDER';
  const stateLabel = set.sealed ? 'sealed · fixed code' : 'can change';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 hidden items-center justify-between gap-2 p-3 font-mono text-[10.5px] uppercase tracking-[0.08em] lg:flex"
    >
      <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-paper/80 px-1.5 py-0.5 text-ink-2 ring-1 ring-inset ring-line">
        <span className={`size-1.5 rounded-full ${set.sealed ? 'bg-ink-3' : 'bg-accent'}`} />
        <span className={set.sealed ? 'text-ink-2' : 'text-accent'}>{badge}</span>
      </span>
      <span className="text-ink-3">{stateLabel}</span>
    </div>
  );
}

/** The hero figure's caption: the same facts the orbit draws, for whichever example it shows. */
export function HeroCaption({ examples, baseIndex }: { examples: HeroExample[]; baseIndex: number }) {
  const preview = useSyncExternalStore(sceneBus.subscribe, getPreview, getServerPreview);
  const ex = examples[preview ?? baseIndex] ?? examples[baseIndex];
  if (!ex) return null;
  return (
    <>
      <span className="text-ink-2">{ex.label}</span>
      <br />
      {ex.holderLead} <span className="text-accent">{ex.holderText}</span>
      <br />
      {ex.code} · mainnet ledger {ledger(ex.asOfLedger)} · recorded
    </>
  );
}
