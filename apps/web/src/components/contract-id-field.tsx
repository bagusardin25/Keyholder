'use client';

import type { Network } from '@keyholder/analyzer';
import { useId, useRef, useState } from 'react';
import type { SearchEntry } from '@/lib/search';
import { type ContractSearch, ResultList } from './contract-search';
import { Switch } from './switch';

const NETWORKS: { value: Network; label: string }[] = [
  { value: 'mainnet', label: 'Mainnet' },
  { value: 'testnet', label: 'Testnet' },
];
/** Room the list of results would like to have, in pixels. */
const WANTED = 400;

/**
 * Takes a contract ID or the name of a project, with the network next to it. The same on every page.
 * `children` is the button, if there is one.
 */
export function ContractIdField({
  value,
  onValue,
  network,
  onNetwork,
  search,
  onPick,
  invalid = false,
  describedBy,
  children,
}: {
  value: string;
  onValue: (v: string) => void;
  network: Network;
  onNetwork: (n: Network) => void;
  /** From `useContractSearch(value)`. */
  search: ContractSearch;
  onPick: (entry: SearchEntry) => void;
  invalid?: boolean;
  describedBy?: string | undefined;
  children?: React.ReactNode;
}) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ up: false, room: WANTED });
  const { results, active, setActive } = search;
  const shown = open && search.ready;

  /** Opens towards the side with more room, also when a phone keyboard covers half of the window. */
  function openList() {
    const box = boxRef.current?.getBoundingClientRect();
    if (box) {
      const view = window.visualViewport;
      const top = view?.offsetTop ?? 0;
      const below = top + (view?.height ?? window.innerHeight) - box.bottom - 16;
      const above = box.top - top - 16;
      const up = below < WANTED && above > below;
      setPlace({ up, room: Math.max(130, Math.min(WANTED, up ? above : below)) });
    }
    setOpen(true);
  }

  function pick(entry: SearchEntry) {
    setOpen(false);
    onPick(entry);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!shown || !results.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (active + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(results[active]!);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div ref={boxRef} className="relative">
      <div className="ask">
        <input
          role="combobox"
          aria-expanded={shown && results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown && results.length ? `${listId}-${active}` : undefined}
          value={value}
          onFocus={search.load}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            onValue(e.target.value);
            search.load();
            openList();
          }}
          aria-label="Project name or contract ID"
          placeholder="Name or contract ID"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={invalid}
          aria-describedby={describedBy}
        />
        <Switch label="Network" value={network} options={NETWORKS} onChange={onNetwork} />
        {children}
      </div>
      {shown && <ResultList id={listId} query={value} search={search} place={place} onPick={pick} />}
    </div>
  );
}
