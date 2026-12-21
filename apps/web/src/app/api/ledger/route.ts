import { explorerUrl, FallbackRpc, NETWORKS } from '@keyholder/analyzer';
import { isNetwork } from '@/lib/inspect';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/ledger?network=mainnet → latest closed ledger, read from public Soroban RPC (header status pill). */
export async function GET(req: Request) {
  const network = new URL(req.url).searchParams.get('network') ?? 'mainnet';
  if (!isNetwork(network)) {
    return Response.json(
      { error: { code: 'invalid_network', message: 'network must be mainnet or testnet' } },
      { status: 400 },
    );
  }
  const rpc = new FallbackRpc(NETWORKS[network], { timeoutMs: 5000 });
  try {
    const latest = await rpc.call((s) => s.getLatestLedger());
    return Response.json(
      {
        network,
        sequence: latest.sequence,
        protocolVersion: Number(latest.protocolVersion),
        rpcUrl: rpc.lastUrl,
        explorer: explorerUrl(network, 'ledger', latest.sequence),
        readAt: new Date().toISOString(),
      },
      { headers: { 'cache-control': 'public, max-age=0, s-maxage=4, stale-while-revalidate=10' } },
    );
  } catch (e) {
    return Response.json(
      { error: { code: 'rpc_unavailable', message: e instanceof Error ? e.message : String(e) } },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    );
  }
}
