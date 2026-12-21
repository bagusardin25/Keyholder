import { NETWORKS } from '@keyholder/analyzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/health → latency of each public RPC (smoke test). */
export async function GET() {
  const urls = [...NETWORKS.mainnet.rpcUrls, ...NETWORKS.testnet.rpcUrls];
  const rpc = await Promise.all(
    urls.map(async (url) => {
      const started = Date.now();
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getLatestLedger' }),
          signal: AbortSignal.timeout(5000),
        });
        const json = (await res.json()) as { result?: { sequence: number; protocolVersion: number } };
        return {
          url,
          ok: Boolean(json.result),
          latencyMs: Date.now() - started,
          ledger: json.result?.sequence,
          protocol: json.result?.protocolVersion,
        };
      } catch (e) {
        return {
          url,
          ok: false,
          latencyMs: Date.now() - started,
          error: e instanceof Error ? e.message : String(e),
        };
      }
    }),
  );
  return Response.json({ ok: rpc.some((r) => r.ok), rpc });
}
