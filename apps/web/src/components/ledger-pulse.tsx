'use client';

import { useEffect, useState } from 'react';

type LedgerState =
  | { status: 'loading' }
  | { status: 'ok'; sequence: number; protocolVersion: number; explorer: string }
  | { status: 'error' };

const POLL_MS = 8000;

/**
 * Live status pill: the latest closed mainnet ledger, read through /api/ledger
 * (public Soroban RPC). Polls only while the tab is visible.
 */
export function LedgerPulse() {
  const [state, setState] = useState<LedgerState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch('/api/ledger?network=mainnet', { cache: 'no-store' });
          if (!res.ok) throw new Error(String(res.status));
          const json = (await res.json()) as { sequence: number; protocolVersion: number; explorer: string };
          if (!cancelled)
            setState({
              status: 'ok',
              sequence: json.sequence,
              protocolVersion: json.protocolVersion,
              explorer: json.explorer,
            });
        } catch {
          if (!cancelled) setState((s) => (s.status === 'ok' ? s : { status: 'error' }));
        }
      }
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    }

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const base =
    'hidden shrink-0 items-center gap-2 rounded-full border border-line bg-surface/80 py-1 pl-2.5 pr-3 font-mono text-[12px] text-ink-2 md:inline-flex';

  if (state.status === 'ok') {
    return (
      <a
        href={state.explorer}
        target="_blank"
        rel="noreferrer"
        className={`${base} transition-colors hover:border-line-strong hover:text-ink`}
        title="Latest closed mainnet ledger, read from public Soroban RPC. Opens it on StellarExpert."
      >
        <span aria-hidden="true" className="size-1.5 animate-pulse-dot rounded-full bg-met" />
        <span className="text-ink">mainnet</span>
        <span aria-hidden="true" className="text-line-strong">
          ·
        </span>
        <span className="tabular-nums">
          ledger{' '}
          <span key={state.sequence} className="animate-tick text-ink">
            {state.sequence.toLocaleString('en-US')}
          </span>
        </span>
        <span aria-hidden="true" className="text-line-strong">
          ·
        </span>
        <span>p{state.protocolVersion}</span>
      </a>
    );
  }

  return (
    <span
      className={base}
      title={
        state.status === 'error'
          ? 'Public Soroban RPC did not answer. Reports fall back to recorded data.'
          : undefined
      }
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${state.status === 'error' ? 'bg-fail' : 'bg-ink-3 animate-shimmer'}`}
      />
      {state.status === 'error' ? 'RPC unreachable' : 'reading ledger…'}
    </span>
  );
}
