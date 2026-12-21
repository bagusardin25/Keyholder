import { FIXTURES } from '@/data/fixtures';

/** GET /api/fixtures → the demo fixtures and, once deployed, their contract IDs and transactions. */
export function GET() {
  return Response.json({ fixtures: FIXTURES });
}
