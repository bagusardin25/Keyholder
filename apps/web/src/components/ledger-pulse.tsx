'use client';

import { useEffect, useRef, useState } from 'react';

type LedgerState =
  | { status: 'loading' }
  | { status: 'ok'; sequence: number; protocolVersion: number; explorer: string }
  | { status: 'error' };

const POLL_MS = 8000;

/**
 * The latest closed mainnet ledger, read through /api/ledger (public Soroban RPC).
 * It asks only while it is on screen in a visible tab, so an idle page costs nothing.
 */
export function LedgerPulse() {
  const [state, setState] = useState<LedgerState>({ status: 'loading' });
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let onScreen = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    async function tick() {
      clearTimeout(timer);
      if (!onScreen || cancelled) return;
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch('/api/ledger?network=mainnet', { cache: 'no-store' });
          if (!res.ok) throw new Error(String(res.status));
          const json = (await res.json()) as { sequence: number; protocolVersion: number; explorer: string };
          if (!cancelled) setState({ status: 'ok', ...json });
        } catch {
          if (!cancelled) setState((s) => (s.status === 'ok' ? s : { status: 'error' }));
        }
      }
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    }

    const io = new IntersectionObserver(([entry]) => {
      const now = Boolean(entry?.isIntersecting);
      if (now === onScreen) return;
      onScreen = now;
      void tick();
    });
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      clearTimeout(timer);
    };
  }, []);

  return (
    <p ref={ref} className="tabular-nums">
      {state.status === 'ok' ? (
        <a className="link" href={state.explorer} target="_blank" rel="noreferrer">
          Mainnet ledger {state.sequence.toLocaleString('en-US')}, protocol {state.protocolVersion}
        </a>
      ) : state.status === 'error' ? (
        'The public RPC did not answer'
      ) : (
        'Reading the latest ledger…'
      )}
    </p>
  );
}
