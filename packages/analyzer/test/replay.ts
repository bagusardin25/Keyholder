/**
 * Whole reads of real contracts, recorded once and replayed without a network. A recording holds every
 * answer that the RPC and Horizon gave, by request, and the clock at that moment.
 *
 *   pnpm --filter @keyholder/analyzer record:reads     records them again
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Network } from '../src/types.ts';

export interface Read {
  network: Network;
  contractId: string;
  recordedAt: number;
  answers: Record<string, unknown>;
}

const DIR = join(import.meta.dirname, 'fixtures', 'reads');
export const readFile = (name: string) => join(DIR, `${name}.json`);
export const loadRead = (name: string): Read => JSON.parse(readFileSync(readFile(name), 'utf8')) as Read;

type Fetch = typeof globalThis.fetch;

/** The same question has the same key, whichever RPC endpoint it goes to and whatever its request id is. */
export async function questionOf(
  ...[input, init]: Parameters<Fetch>
): Promise<{ key: string; id?: unknown }> {
  const request = new Request(input, init);
  if (request.method === 'GET') return { key: request.url };
  const { id, method, params } = JSON.parse(await request.text()) as Record<string, unknown>;
  return { key: `${method} ${JSON.stringify(params ?? null)}`, id };
}

/** A `fetch` that knows only what was recorded. Anything else fails, like a host that is down. */
export function replay(read: Read): Fetch {
  return async (input, init) => {
    const { key, id } = await questionOf(input, init);
    if (!(key in read.answers)) throw new TypeError(`not recorded: ${key.slice(0, 160)}`);
    const answer = read.answers[key];
    return Response.json(id === undefined ? answer : { jsonrpc: '2.0', id, result: answer });
  };
}
