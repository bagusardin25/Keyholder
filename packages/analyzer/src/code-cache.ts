/**
 * Analyzed contract code by Wasm hash. Code is content-addressed, so an entry can never go
 * stale. Many contracts share the same code, and this saves downloading and parsing it again.
 */
import { analyzeWasm } from './code.ts';
import { readWasm } from './ledger.ts';
import type { FallbackRpc } from './network.ts';

type Analyzed = ReturnType<typeof analyzeWasm>;

const MAX_ENTRIES = 64;
const cache = new Map<string, Promise<Analyzed>>();

export function readCode(rpc: FallbackRpc, wasmHash: string): Promise<Analyzed> {
  const hit = cache.get(wasmHash);
  if (hit) {
    // Move to the end: the first key is always the one unused for longest.
    cache.delete(wasmHash);
    cache.set(wasmHash, hit);
    return hit;
  }
  const fresh = readWasm(rpc, wasmHash).then(analyzeWasm);
  cache.set(wasmHash, fresh);
  fresh.catch(() => cache.delete(wasmHash));
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  return fresh;
}
