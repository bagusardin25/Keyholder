import 'server-only';
import {
  type ContractReport,
  inspectContract,
  KeyholderError,
  type Network,
  type ReadStep,
} from '@keyholder/analyzer';
import { FIXTURE_LABELS, FIXTURE_SOURCES } from '@/data/fixtures';
import { recordedReport } from './recorded';
import { KNOWN_SOURCES } from './report';

export type ReportSource = 'live' | 'recorded';

export interface SourcedReport {
  report: ContractReport;
  source: ReportSource;
  /** Why a recording is shown instead of a live read. */
  fallbackReason?: string;
}

/** Signed builds that were checked before. They never change, so they need no new lookup. */
const KNOWN = new Map([...KNOWN_SOURCES, ...Object.entries(FIXTURE_SOURCES)]);
const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: ContractReport }>();

export function isNetwork(v: string): v is Network {
  return v === 'mainnet' || v === 'testnet';
}

/**
 * Live read with a 60 s in-memory cache. If every RPC fails and Keyholder has a
 * recording of this contract, the recording is returned and labelled as such.
 */
export async function getReport(
  network: Network,
  contractId: string,
  onStep?: (step: ReadStep) => void,
): Promise<SourcedReport> {
  const key = `${network}:${contractId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return { report: hit.value, source: 'live' };
  try {
    const report = await inspectContract(contractId, {
      network,
      source: { known: KNOWN },
      ...(onStep ? { onStep } : {}),
      ...(network === 'testnet' ? { fixtures: FIXTURE_LABELS } : {}),
    });
    cache.set(key, { at: Date.now(), value: report });
    return { report, source: 'live' };
  } catch (e) {
    const recorded = recordedReport(network, contractId);
    if (recorded && e instanceof KeyholderError && e.code === 'rpc_unavailable') {
      return {
        report: recorded,
        source: 'recorded',
        fallbackReason: 'All public RPC endpoints failed just now.',
      };
    }
    throw e;
  }
}

export type Steps = Record<ReadStep, Promise<void>>;

/** Starts a live read and tells how far it is: each step is a promise that settles when it is done. */
export function startReading(
  network: Network,
  contractId: string,
): { result: Promise<SourcedReport>; steps: Steps } {
  const finish = new Map<ReadStep, () => void>();
  const step = (name: ReadStep) => new Promise<void>((resolve) => finish.set(name, resolve));
  const steps: Steps = {
    contract: step('contract'),
    code: step('code'),
    upgrade: step('upgrade'),
    signers: step('signers'),
  };
  const result = getReport(network, contractId, (name) => finish.get(name)?.()).finally(() => {
    // A cached or a failed read skips steps; nobody should wait for those.
    for (const done of finish.values()) done();
  });
  return { result, steps };
}

/** The request itself cannot be used, for example because its body is not JSON. */
export class BadRequest extends Error {}

export function errorStatus(e: unknown): { status: number; code: string; message: string } {
  if (e instanceof BadRequest) return { status: 400, code: 'bad_request', message: e.message };
  if (e instanceof KeyholderError) {
    const status = { invalid_id: 400, not_found: 404, rpc_unavailable: 503, not_wasm: 400, too_large: 413 }[
      e.code
    ];
    return { status, code: e.code, message: e.message };
  }
  return { status: 500, code: 'internal', message: e instanceof Error ? e.message : 'Unexpected error' };
}
