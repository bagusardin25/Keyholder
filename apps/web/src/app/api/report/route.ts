import mainnet from '../../../../../../evidence/mainnet-report.json';

/** GET /api/report → the mainnet report exactly as `pnpm report:mainnet` wrote it. */
export function GET() {
  return Response.json(mainnet);
}
