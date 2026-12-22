/** Finding a contract by the name of its project. Safe for the browser. */
import type { Network } from '@keyholder/analyzer';
import type { Tone } from './verdict';

/** Contracts of one project that share a name and an answer are one entry; `id` is the one it opens. */
export interface SearchEntry {
  id: string;
  network: Network;
  name: string;
  /** The web domain of the project, or what else tells the reader whose contract this is. */
  from: string;
  by: string;
  tone: Tone;
  count: number;
  /** `id` has a full recording, so its report opens at once. Those are the well-known contracts. */
  full?: true;
}

const plain = (s: string) => s.toLowerCase().trim();

/** 0 is no match; higher is better. A name that starts with the query beats one that contains it. */
function score(query: string, name: string, from: string): number {
  const n = plain(name);
  const f = plain(from);
  if (n === query) return 6;
  if (n.startsWith(query)) return 5;
  if (f.startsWith(query)) return 4;
  if (n.split(/[^a-z0-9]+/).some((word) => word.startsWith(query))) return 3;
  if (n.includes(query)) return 2;
  return f.includes(query) ? 1 : 0;
}

export const matches = (query: string, name: string, from: string) => score(plain(query), name, from) > 0;

export function search(entries: SearchEntry[], query: string, limit: number): SearchEntry[] {
  const q = plain(query);
  if (q.length < 2) return [];
  return entries
    .map((entry) => ({ entry, points: score(q, entry.name, entry.from) }))
    .filter((x) => x.points > 0)
    .sort(
      (a, b) =>
        b.points - a.points ||
        Number(b.entry.full ?? 0) - Number(a.entry.full ?? 0) ||
        b.entry.count - a.entry.count,
    )
    .slice(0, limit)
    .map((x) => x.entry);
}
