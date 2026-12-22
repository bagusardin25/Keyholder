/**
 * Reads every mainnet contract in data/mainnet-contracts.json that belongs to a named domain
 * and writes evidence/mainnet-report.json, which the Report page shows. Read-only: upgrades
 * are simulated, never signed or sent. Takes several minutes on public RPC endpoints.
 *
 *   pnpm report:mainnet                      every contract
 *   pnpm report:mainnet --domain xoxno.com   only that project; the other rows stay as they are
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ANALYZER_VERSION,
  approvalFunction,
  type ContractReport,
  type Control,
  chainDelay,
  inspectContract,
  KeyholderError,
  mainHolder,
  type PreparedUpgrade,
  proposalDelay,
  provenPaths,
  type SourceProof,
} from '@keyholder/analyzer';

const root = join(import.meta.dirname, '..');
/** Gentle on the free public endpoints. */
const PARALLEL = 4;
const ATTEMPTS = 4;

interface Listed {
  contractId: string;
  name: string;
  domain: string | null;
  tags: string[];
}

export interface ReportRow {
  contractId: string;
  name: string;
  domain: string;
  kind: ContractReport['executable']['kind'];
  wasmHash?: string;
  codeCanChange: ContractReport['summary']['codeCanChange'];
  changedBy: string;
  basis: ContractReport['summary']['basis'];
  /** What signs: an account (with the signatures it needs), a contract, or nothing that was found. */
  signer: {
    address: string;
    type: Control['type'];
    required?: number;
    total?: number;
    contractKind?: string;
  }[];
  upgradeFn?: string;
  delaySeconds?: number;
  /** The contract collects approvals, so whoever starts an upgrade may not be able to finish it. */
  approvalFn?: string;
  /** An upgrade is already prepared on the ledger, and this function finishes it now. */
  preparedFn?: string;
  /** When a contract has to sign: who runs it, step by step. */
  controllers?: { contractId: string; basis: string; by: string }[];
  /** A timelock behind the contract that signs makes every upgrade wait this long. */
  behindDelaySeconds?: number;
  interfaceProtocol?: number;
  /** Where the code comes from. The proof itself is in `sources`, by Wasm hash. */
  source?: SourceProof['status'];
  /** New code that waits to be applied. */
  prepared?: PreparedUpgrade;
  asOfLedger: number;
}

const list = JSON.parse(await readFile(join(root, 'data', 'mainnet-contracts.json'), 'utf8')) as {
  source: string;
  commit: string;
  contracts: Listed[];
};
const named = list.contracts.filter((c): c is Listed & { domain: string } => c.domain !== null);
const only = process.argv.includes('--domain')
  ? process.argv[process.argv.indexOf('--domain') + 1]
  : undefined;
const targets = only === undefined ? named : named.filter((c) => c.domain === only);
if (!targets.length) throw new Error(`No contract on the list belongs to ${only}`);
const controls = new Map<string, Promise<Control>>();

const rows: ReportRow[] = [];
/** Verified proofs by Wasm hash. They never change, so the website does not look them up again. */
const sources = new Map<string, SourceProof>();
const unread: { contractId: string; name: string; domain: string; reason: string }[] = [];

const last = JSON.parse(await readFile(join(root, 'evidence', 'mainnet-report.json'), 'utf8')) as {
  analyzerVersion: string;
  rows: ReportRow[];
  unread: typeof unread;
  sources: Record<string, SourceProof>;
};
const known = new Map(Object.entries(last.sources));
if (only !== undefined) {
  // Rows of two analyzer versions cannot be compared, so they are never mixed.
  if (last.analyzerVersion !== ANALYZER_VERSION)
    throw new Error(
      `The report was written by analyzer ${last.analyzerVersion}, this is ${ANALYZER_VERSION}. Run it without --domain.`,
    );
  rows.push(...last.rows.filter((r) => r.domain !== only));
  unread.push(...last.unread.filter((r) => r.domain !== only));
  for (const { wasmHash } of rows) {
    const proof = wasmHash && known.get(wasmHash);
    if (proof) sources.set(wasmHash, proof);
  }
}
let next = 0;
let done = 0;
const started = Date.now();

async function read(c: Listed & { domain: string }): Promise<void> {
  let reason = '';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const r = await inspectContract(c.contractId, { network: 'mainnet', controls, source: { known } });
      // A lookup that failed is not an answer. Read it again instead of reporting "unknown".
      const flaky =
        r.notes.some((n) => n.startsWith('The upgrade could not be simulated')) ||
        r.powers.some(
          (p) => p.control.type === 'unknown' && /failed|Could not read/.test(p.control.reason),
        ) ||
        Boolean(r.source?.detail.includes('could not be looked up'));
      if (flaky && attempt < ATTEMPTS) {
        for (const p of r.powers) if (p.control.type === 'unknown') controls.delete(p.address);
        throw new Error(r.notes[0] ?? 'a signer account could not be read');
      }
      rows.push(toRow(c, r));
      return;
    } catch (e) {
      reason = e instanceof Error ? e.message : String(e);
      if (e instanceof KeyholderError && e.code === 'not_found') break;
      await new Promise((ok) => setTimeout(ok, 1500 * attempt));
    }
  }
  unread.push({ contractId: c.contractId, name: c.name, domain: c.domain, reason: reason.slice(0, 200) });
}

function toRow(c: Listed & { domain: string }, r: ContractReport): ReportRow {
  const proofs = provenPaths(r.proofs);
  const holder = mainHolder(r);
  const signers = proofs.length
    ? proofs.flatMap((p) => p.signers)
    : r.summary.codeCanChange === 'no' || !holder
      ? []
      : [{ address: holder.address, control: holder.control }];
  const seen = new Set<string>();
  const row: ReportRow = {
    contractId: c.contractId,
    name: c.name,
    domain: c.domain,
    kind: r.executable.kind,
    codeCanChange: r.summary.codeCanChange,
    changedBy: r.summary.changedBy,
    basis: r.summary.basis,
    signer: signers
      .filter((s) => !seen.has(s.address) && seen.add(s.address))
      .map(({ address, control: k }) => ({
        address,
        type: k.type,
        ...(k.type === 'multisig' || k.type === 'single_key' ? { required: k.required, total: k.total } : {}),
        ...(k.type === 'contract' ? { contractKind: k.contractKind } : {}),
      })),
    asOfLedger: r.asOfLedger,
  };
  if (r.code) row.wasmHash = r.code.wasmHash;
  if (r.code?.interfaceProtocol !== undefined) row.interfaceProtocol = r.code.interfaceProtocol;
  const fn = proofs[0]?.fn ?? r.code?.upgradePaths[0]?.fn;
  if (fn) row.upgradeFn = fn;
  const delay = proposalDelay(r.proofs);
  if (delay !== undefined) row.delaySeconds = delay;
  const approve = approvalFunction(r.code);
  if (approve && proofs.some((p) => p.step === 'propose')) row.approvalFn = approve;
  if (r.source) row.source = r.source.status;
  if (r.source?.status === 'verified' && r.code) sources.set(r.code.wasmHash, r.source);
  if (r.prepared) row.prepared = r.prepared;
  if (r.controllers.length)
    row.controllers = r.controllers.map(({ contractId, basis, by }) => ({ contractId, basis, by }));
  const behind = chainDelay(r.controllers);
  if (behind !== undefined) row.behindDelaySeconds = behind;
  const prepared = r.proofs.find((p) => p.status === 'proven' && p.pending);
  if (prepared) row.preparedFn = prepared.fn;
  return row;
}

console.log(`Reading ${targets.length} contracts from ${list.source} at ${list.commit}…`);
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (next < targets.length) {
      await read(targets[next++]!);
      if (++done % 25 === 0)
        console.log(
          `${done}/${targets.length}  ${Math.round((Date.now() - started) / 1000)} s  unread ${unread.length}`,
        );
    }
  }),
);

const order = new Map(named.map((t, i) => [t.contractId, i]));
rows.sort((a, b) => order.get(a.contractId)! - order.get(b.contractId)!);
await mkdir(join(root, 'evidence'), { recursive: true });
await writeFile(
  join(root, 'evidence', 'mainnet-report.json'),
  `${JSON.stringify({ network: 'mainnet', analyzerVersion: ANALYZER_VERSION, createdAt: new Date().toISOString(), list: { source: list.source, commit: list.commit, listed: list.contracts.length, withDomain: named.length }, unread, sources: Object.fromEntries([...sources].sort(([a], [b]) => a.localeCompare(b))), rows }, null, 1)}\n`,
);
console.log(
  `Wrote evidence/mainnet-report.json: ${rows.length} read, ${unread.length} unread, ${Math.round((Date.now() - started) / 1000)} s`,
);
process.exit(0);
