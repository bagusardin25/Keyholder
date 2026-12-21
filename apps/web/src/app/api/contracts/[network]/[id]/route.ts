import { errorStatus, getReport, isNetwork } from '@/lib/inspect';

export const runtime = 'nodejs';

/** GET /api/contracts/:network/:id → ContractReport. */
export async function GET(_req: Request, { params }: { params: Promise<{ network: string; id: string }> }) {
  const { network, id } = await params;
  if (!isNetwork(network)) {
    return Response.json(
      { error: { code: 'invalid_network', message: 'network must be mainnet or testnet' } },
      { status: 400 },
    );
  }
  try {
    const { report, source } = await getReport(network, id);
    return Response.json(report, {
      headers: {
        'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
        'x-keyholder-source': source,
      },
    });
  } catch (e) {
    const { status, code, message } = errorStatus(e);
    return Response.json({ error: { code, message } }, { status });
  }
}
