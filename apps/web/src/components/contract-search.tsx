'use client';

import { useCallback, useMemo, useState } from 'react';
import { CONTRACT_ID_RE, shortId } from '@/lib/format';
import { type SearchEntry, search } from '@/lib/search';
import type { Tone } from '@/lib/verdict';
import { KeyMark } from './key-glyph';

const LIMIT = 6;

/** One request per visit, shared by every form on the page. */
let request: Promise<SearchEntry[]> | undefined;
const loadEntries = () => {
  request ??= fetch('/api/names')
    .then((r) => (r.ok ? (r.json() as Promise<SearchEntry[]>) : Promise.reject(new Error(String(r.status)))))
    .catch((e: unknown) => {
      request = undefined;
      throw e;
    });
  return request;
};

export interface ContractSearch {
  results: SearchEntry[];
  /** Position of the result that Enter opens. */
  active: number;
  setActive: (i: number) => void;
  /** The query is a name, and the list of names is there to look it up. */
  ready: boolean;
  load: () => void;
}

/** What the text in a contract field could mean, when it is not an ID. */
export function useContractSearch(value: string): ContractSearch {
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [choice, setChoice] = useState({ value: '', at: 0 });
  const isId = CONTRACT_ID_RE.test(value.trim().toUpperCase());
  const results = useMemo(
    () => (entries && !isId ? search(entries, value, LIMIT) : []),
    [entries, isId, value],
  );
  return {
    results,
    // A new query starts at its best match again.
    active: choice.value === value ? Math.min(choice.at, Math.max(results.length - 1, 0)) : 0,
    setActive: (at) => setChoice({ value, at }),
    ready: entries !== null && !isId && value.trim().length >= 2,
    load: useCallback(() => {
      // Without the list the field still takes an ID, so a failed request needs no message.
      loadEntries().then(setEntries, () => {});
    }, []),
  };
}

export function ResultList({
  id,
  query,
  search: { results, active, setActive },
  place,
  onPick,
}: {
  id: string;
  query: string;
  search: ContractSearch;
  place: { up: boolean; room: number };
  onPick: (entry: SearchEntry) => void;
}) {
  const box = `absolute left-0 z-30 w-full max-w-[600px] overflow-y-auto rounded-[26px] border-2 border-night bg-white p-1.5 text-night ${place.up ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'}`;
  if (!results.length)
    return (
      <p role="status" className={`${box} px-5 py-4 font-semibold`}>
        No contract here has that name. Paste its ID instead.
      </p>
    );
  return (
    <div id={id} role="listbox" aria-label="Contracts" className={box} style={{ maxHeight: place.room }}>
      {results.map((r, i) => (
        // biome-ignore lint/a11y/useKeyWithClickEvents: the input keeps the focus and handles the keys
        <div
          key={r.id}
          id={`${id}-${i}`}
          role="option"
          tabIndex={-1}
          aria-selected={i === active}
          onMouseMove={() => i !== active && setActive(i)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(r)}
          className="flex cursor-pointer items-center gap-3.5 rounded-[20px] px-3.5 py-2.5 aria-selected:bg-[#e8e8f0]"
        >
          <Mark tone={r.tone} />
          <span className="min-w-0 grow">
            <span className="block truncate font-bold">
              <Found text={r.name} query={query} />
              {r.count > 1 && <span className="font-medium text-[#45446a]">, {r.count} contracts</span>}
            </span>
            <span className="block truncate text-[15px] text-[#45446a]">
              <Found text={r.from} query={query} />, {r.by}
            </span>
          </span>
          <span className="hidden shrink-0 font-mono text-[14px] text-[#45446a] sm:block">
            {shortId(r.id)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The same three marks as on the map. */
function Mark({ tone }: { tone: Tone }) {
  if (tone === 'hot')
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-night text-hot">
        <KeyMark className="size-7" />
      </span>
    );
  return (
    <span
      aria-hidden="true"
      className={`mx-1 size-5 shrink-0 rounded-full ${tone === 'mid' ? 'bg-[#8d8cae]' : 'border-2 border-[#8d8cae]'}`}
    />
  );
}

function Found({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at === -1) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[4px] bg-hot text-night">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}
