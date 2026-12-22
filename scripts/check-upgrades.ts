/**
 * Compares Keyholder's answer with what really happened. Every upgrade on mainnet publishes a system
 * event. For each one from the last days, this reads the transaction to see who authorized the change,
 * asks Keyholder who can upgrade the contract, and checks that both name the same signer.
 * Writes evidence/upgrade-check.json, which the Report page shows. Read-only, no key needed.
 *
 *   pnpm upgrades:check              the last 6 days (public RPC nodes keep about 7)
 *   pnpm upgrades:check --days 1
 *   pnpm upgrades:check --again      the upgrades that are already in the file, with today's answers
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ANALYZER_VERSION,
  type ContractReport,
  FallbackRpc,
  inspectContract,
  knownSteps,
  NETWORKS,
  provenPaths,
} from '@keyholder/analyzer';
import { rpc, StrKey, xdr } from '@stellar/stellar-sdk';
import { unanswered } from './unanswered.ts';

const ROOT = join(import.meta.dirname, '..');
const LEDGERS_PER_DAY = 17_280;
/** Gentle on the free public endpoints. */
const PARALLEL = 3;
const ATTEMPTS = 6;

/** What the network recorded about one upgrade. */
interface Upgrade {
  contractId: string;
  ledger: number;
  closedAt: string;
  txHash: string;
  /** `signature`: signed entries cover the upgrade call. `calls`: contracts made it, and nobody signed for it. */
  through: 'signature' | 'calls';
  /** Who signed, or the contracts on the way to the upgrade call, nearest first. */
  authorizedBy: string[];
  /** Who signed the call that started the transaction, such as the last vote in a multisig. */
  startedBy: string[];
}

export interface UpgradeCheckRow extends Upgrade {
  /** Keyholder's answer, in one phrase. */
  answer: string;
  /** Addresses Keyholder names as signers. */
  named: string[];
  /**
   * `same`: Keyholder names an address that signed, or a contract that was on the way to the upgrade call.
   * (A contract can authorize a call it makes, and also one further down that it allowed.)
   * `different`: Keyholder proved a signer, and it is another one.
   * `not_proven`: Keyholder did not prove a signer, and says so.
   * `now_fixed`: the upgrade put in code that can no longer be changed.
   */
  result: 'same' | 'different' | 'not_proven' | 'now_fixed';
  /**
   * When contracts made the upgrade: does Keyholder name who runs the last one, and is whoever started the
   * transaction among them? `not_named`: Keyholder could not read who runs it, or only guesses.
   */
  runBy?: 'same' | 'different' | 'not_named';
}

const node = new FallbackRpc(NETWORKS.mainnet);

async function retry<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await read();
    } catch (e) {
      if (attempt === ATTEMPTS) throw e;
      await new Promise((ok) => setTimeout(ok, 1500 * attempt));
    }
  }
}

/** The parts of an upgrade event that this script uses. */
type UpgradeEvent = Pick<rpc.Api.EventResponse, 'ledger' | 'ledgerClosedAt' | 'txHash'> & {
  contractId: string;
};

/** Every `executable_update` event since `startLedger`, oldest first. */
async function upgradeEvents(startLedger: number, latest: number): Promise<UpgradeEvent[]> {
  const topic = xdr.ScVal.scvSymbol('executable_update').toXDR('base64');
  const filters: rpc.Api.EventFilter[] = [{ type: 'system', topics: [[topic, '**']] }];
  const found: UpgradeEvent[] = [];
  let request: rpc.Api.GetEventsRequest = { startLedger, filters, limit: 1000 };
  for (;;) {
    const page = await retry(() => node.call((s) => s.getEvents(request)));
    found.push(...page.events.map((e) => ({ ...e, contractId: String(e.contractId) })));
    // A cursor starts with the ledger it stopped at, in the upper 32 bits.
    const reached = Number(BigInt(page.cursor.split('-')[0]!) >> 32n);
    if (reached >= latest) return found;
    request = { cursor: page.cursor, filters, limit: 1000 };
  }
}

/** The parts of a transaction envelope that this script reads, in the JSON form of XDR. */
interface Invocation {
  function: { contract_fn?: { contract_address: string; function_name: string } };
  sub_invocations: Invocation[];
}
interface AuthEntry {
  /** `source_account`, or one of the address credentials. */
  credentials: string | Record<string, unknown>;
  root_invocation: Invocation;
}
interface InvokeOp {
  source: string;
  auth: AuthEntry[];
}
/** One call in the log of a transaction. `caller` is missing for the call that started it. */
interface Call {
  caller?: string;
  callee: string;
  fn: string;
}

/** The contract calls of a transaction. A fee-bump wraps the transaction that matters. */
function invokeOps(envelope: xdr.TransactionEnvelope): InvokeOp[] {
  // biome-ignore lint/suspicious/noExplicitAny: the JSON form of XDR has no types
  let e = envelope.toJSON() as any;
  if (e.tx_fee_bump) e = e.tx_fee_bump.tx.inner_tx;
  const tx = e.tx.tx;
  // biome-ignore lint/suspicious/noExplicitAny: same
  return tx.operations.flatMap((op: any) => {
    const call = op.body.invoke_host_function;
    return call ? [{ source: op.source_account ?? tx.source_account, auth: call.auth }] : [];
  });
}

/** Who gave an authorization entry. Address credentials hold the address at different depths. */
function authorizer(entry: AuthEntry, source: string): string {
  if (typeof entry.credentials === 'string') return source;
  let node: unknown = Object.values(entry.credentials)[0];
  while (node && typeof node === 'object') {
    const { address, ...rest } = node as Record<string, unknown>;
    if (typeof address === 'string') return address;
    node = address ?? Object.values(rest)[0];
  }
  return source;
}

const covers = (i: Invocation, { callee, fn }: Call): boolean =>
  (i.function.contract_fn?.contract_address === callee && i.function.contract_fn.function_name === fn) ||
  i.sub_invocations.some((sub) => covers(sub, { callee, fn }));

/** Follows the node's log and returns the calls that were running when `contractId` changed its code. */
function callsAtUpgrade(log: xdr.DiagnosticEvent[], contractId: string): Call[] | undefined {
  const running: Call[] = [];
  for (const entry of log) {
    // biome-ignore lint/suspicious/noExplicitAny: the JSON form of XDR has no types
    const { contract_id: contract, body } = (entry.toJSON() as any).event;
    const [kind, callee, fn] = body.v0.topics;
    if (kind?.symbol === 'fn_call') {
      // A call that failed leaves no return in the log. It ended if someone else is calling now.
      while (running.length && running.at(-1)!.callee !== contract) running.pop();
      const id = StrKey.encodeContract(Buffer.from(callee.bytes, 'hex'));
      running.push({ ...(contract ? { caller: contract } : {}), callee: id, fn: fn.symbol });
    } else if (kind?.symbol === 'fn_return') running.pop();
    else if (kind?.symbol === 'executable_update' && contract === contractId) return running;
  }
  return undefined;
}

async function readUpgrade(event: UpgradeEvent): Promise<Upgrade> {
  const { contractId } = event;
  const { envelope, calls } = await retry(() =>
    node.call(async (s) => {
      const tx = await s.getTransaction(event.txHash);
      if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`transaction ${tx.status}`);
      const found = callsAtUpgrade(tx.diagnosticEventsXdr ?? [], contractId);
      if (!found?.length) throw new Error('this node kept no log of the calls');
      return { envelope: tx.envelopeXdr, calls: found };
    }),
  );
  const signersOf = (call: Call) =>
    invokeOps(envelope).flatMap((op) =>
      op.auth.filter((a) => covers(a.root_invocation, call)).map((a) => authorizer(a, op.source)),
    );
  const signed = signersOf(calls.at(-1)!);
  return {
    contractId,
    ledger: event.ledger,
    closedAt: event.ledgerClosedAt,
    txHash: event.txHash,
    startedBy: [...new Set(signersOf(calls[0]!))],
    ...(signed.length
      ? { through: 'signature', authorizedBy: [...new Set(signed)] }
      : { through: 'calls', authorizedBy: [...new Set(calls.flatMap((c) => c.caller ?? []))].reverse() }),
  };
}

async function ask(contractId: string): Promise<ContractReport> {
  const report = await inspectContract(contractId, { network: 'mainnet' });
  const gap = unanswered(report);
  if (gap) throw new Error(gap.reason);
  return report;
}

function compare(upgrade: Upgrade, report: ContractReport): UpgradeCheckRow {
  const { summary, proofs, controllers } = report;
  const named = [...new Set(provenPaths(proofs).flatMap((p) => p.signers.map((s) => s.address)))];
  const result =
    summary.codeCanChange === 'no'
      ? 'now_fixed'
      : !named.length
        ? 'not_proven'
        : upgrade.authorizedBy.some((a) => named.includes(a))
          ? 'same'
          : 'different';
  const row = { ...upgrade, answer: summary.changedBy, named, result } as const;
  if (upgrade.through !== 'calls') return row;
  const last = knownSteps(controllers).length === controllers.length ? controllers.at(-1) : undefined;
  const people = last?.signers.map((s) => s.address) ?? [];
  const runBy = !people.length
    ? 'not_named'
    : upgrade.startedBy.some((a) => people.includes(a))
      ? 'same'
      : 'different';
  return { ...row, runBy };
}

const args = process.argv;
const again = args.includes('--again');
const FILE = join(ROOT, 'evidence', 'upgrade-check.json');
const before = again
  ? (JSON.parse(await readFile(FILE, 'utf8')) as {
      createdAt: string;
      days: number;
      ledgers: [number, number];
      rows: (UpgradeEvent & { closedAt: string })[];
    })
  : undefined;
const days = before?.days ?? Number(args.includes('--days') ? args[args.indexOf('--days') + 1] : 6);
if (!(days > 0 && days <= 7)) throw new Error('--days must be above 0 and at most 7');

const started = Date.now();
const latest = before?.ledgers[1] ?? (await retry(() => node.call((s) => s.getLatestLedger()))).sequence;
const from = before?.ledgers[0] ?? latest - Math.round(days * LEDGERS_PER_DAY);
const events =
  before?.rows.map((r) => ({ ...r, ledgerClosedAt: r.closedAt })) ?? (await upgradeEvents(from, latest));
console.log(
  `${events.length} upgrades in ledgers ${from} to ${latest}. Asking Keyholder about each contract…`,
);

const rows: UpgradeCheckRow[] = [];
const unread: { contractId: string; txHash: string; reason: string }[] = [];
const reports = new Map<string, Promise<ContractReport>>();
const queue = [...events];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let event = queue.shift(); event; event = queue.shift()) {
      const { contractId } = event;
      try {
        const report = reports.get(contractId) ?? retry(() => ask(contractId));
        reports.set(contractId, report);
        // Together, so that a report that fails is caught here and not left unhandled.
        rows.push(compare(...(await Promise.all([readUpgrade(event), report]))));
      } catch (e) {
        const reason = String(e instanceof Error ? e.message : e).slice(0, 200);
        unread.push({ contractId, txHash: event.txHash, reason });
      }
    }
  }),
);
rows.sort((a, b) => b.ledger - a.ledger);

/** `createdAt`: when the upgrades were collected. `answeredAt`: when Keyholder was asked about them. */
const now = new Date().toISOString();
await mkdir(join(ROOT, 'evidence'), { recursive: true });
await writeFile(
  FILE,
  `${JSON.stringify({ network: 'mainnet', analyzerVersion: ANALYZER_VERSION, createdAt: before?.createdAt ?? now, answeredAt: now, days, ledgers: [from, latest], unread, rows }, null, 1)}\n`,
);
const count = (result: UpgradeCheckRow['result']) => rows.filter((r) => r.result === result).length;
console.log(
  `same signer ${count('same')} · different ${count('different')} · not proven ${count('not_proven')} · code now fixed ${count('now_fixed')} · unread ${unread.length}`,
);
const run = (as: UpgradeCheckRow['runBy']) => rows.filter((r) => r.runBy === as).length;
console.log(
  `made by contracts: a named key started it ${run('same')} · another one ${run('different')} · not named ${run('not_named')}`,
);
for (const r of rows.filter((x) => x.result === 'different')) {
  console.log(`different: ${r.contractId}  ${r.txHash}`);
  console.log(
    `  ${r.through}: ${r.authorizedBy.join(', ') || 'nobody'} · named ${r.named.join(', ')} (${r.answer})`,
  );
}
console.log(`Wrote evidence/upgrade-check.json in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(0);
