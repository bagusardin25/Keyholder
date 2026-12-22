import {
  analyzeWasm,
  type CodeFacts,
  diffCode,
  isWasm,
  KeyholderError,
  WasmFormatError,
} from '@keyholder/analyzer';
import { BadRequest, errorStatus, getReport, isNetwork } from '@/lib/inspect';

export const runtime = 'nodejs';

const MAX_BYTES = 256 * 1024;

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const body: unknown = await req.json().catch(() => {
    throw new BadRequest('The request body is not valid JSON.');
  });
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new BadRequest('The request body must be a JSON object.');
  return body as Record<string, unknown>;
}

function decode(b64: unknown, field: string): Uint8Array {
  if (typeof b64 !== 'string' || !b64) throw new BadRequest(`${field} is missing.`);
  const bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  if (bytes.length > MAX_BYTES)
    throw new KeyholderError('too_large', `${field} is ${bytes.length} bytes; the limit is ${MAX_BYTES}.`);
  if (!isWasm(bytes)) throw new KeyholderError('not_wasm', `${field} is not a WebAssembly file.`);
  return bytes;
}

/** Reads one uploaded file. A damaged file is the sender's mistake, not an error of the server. */
function facts(b64: unknown, field: string): CodeFacts {
  try {
    const { metaRaw: _unused, ...code } = analyzeWasm(decode(b64, field));
    return code;
  } catch (e) {
    if (e instanceof WasmFormatError)
      throw new KeyholderError('not_wasm', `${field} is damaged or incomplete: ${e.message}.`);
    throw e;
  }
}

/**
 * POST /api/diff
 * Either `{ network, contractId, wasmBase64 }` (live contract vs candidate Wasm)
 * or `{ baseWasmBase64, wasmBase64 }` (two Wasm files).
 */
export async function POST(req: Request) {
  try {
    const body = await readBody(req);
    const candidate = facts(body.wasmBase64, 'wasmBase64');
    let base: CodeFacts;
    let baseLabel: string;
    if (typeof body.baseWasmBase64 === 'string') {
      base = facts(body.baseWasmBase64, 'baseWasmBase64');
      baseLabel = 'uploaded base Wasm';
    } else {
      const network = String(body.network ?? 'mainnet');
      if (!isNetwork(network)) throw new KeyholderError('invalid_id', 'network must be mainnet or testnet');
      const { report } = await getReport(network, String(body.contractId ?? ''));
      if (!report.code)
        throw new KeyholderError(
          'not_wasm',
          'The live contract has no Wasm to compare (Stellar Asset Contract or unresolved reference).',
        );
      base = report.code;
      baseLabel = `live ${network} contract ${report.contractId} at ledger ${report.asOfLedger}`;
    }
    return Response.json({ baseLabel, base, candidate, diff: diffCode(base, candidate) });
  } catch (e) {
    const { status, code, message } = errorStatus(e);
    return Response.json({ error: { code, message } }, { status });
  }
}
