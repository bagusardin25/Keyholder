import { buildEcosystemReport } from '@/lib/report';

/** GET /api/report → the dated ecosystem snapshot (preview sample until the full run in P7). */
export function GET() {
  return Response.json(buildEcosystemReport());
}
