import { searchEntries } from '@/lib/names';

export const dynamic = 'force-static';

/** GET /api/names → the contracts that can be found by name. The form loads it when it gets the focus. */
export function GET() {
  return Response.json(searchEntries());
}
