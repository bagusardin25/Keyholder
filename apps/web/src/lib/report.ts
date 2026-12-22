import {
  type ContractReport,
  type Control,
  formatDelay,
  type PreparedUpgrade,
  type SourceProof,
} from '@keyholder/analyzer';
import mainnet from '../../../../evidence/mainnet-report.json';
import { shortId } from './format';
import { type Answer, type AnswerKind, type MapData, type Verdict, verdictFrom, waitIn } from './verdict';

/** One contract as `pnpm report:mainnet` wrote it (scripts/report-mainnet.ts). */
export interface MainnetRow {
  contractId: string;
  name: string;
  domain: string;
  kind: ContractReport['executable']['kind'];
  wasmHash?: string;
  codeCanChange: ContractReport['summary']['codeCanChange'];
  changedBy: string;
  basis: ContractReport['summary']['basis'];
  signer: {
    address: string;
    type: Control['type'];
    required?: number;
    total?: number;
    contractKind?: string;
  }[];
  upgradeFn?: string;
  delaySeconds?: number;
  behindDelaySeconds?: number;
  /** The simulation got past the timelock without its delay. */
  skipsDelay?: boolean;
  approvalFn?: string;
  preparedFn?: string;
  interfaceProtocol?: number;
  source?: SourceProof['status'];
  prepared?: PreparedUpgrade;
  asOfLedger: number;
}

/** Signed builds that were checked for the report, by Wasm hash. They never change. */
export const KNOWN_SOURCES: ReadonlyMap<string, SourceProof> = new Map(
  Object.entries(mainnet.sources as Record<string, SourceProof>),
);

/** Contracts of one domain that get the same answer. */
export interface Setup {
  answer: string;
  kind: AnswerKind;
  proven: boolean;
  contracts: { contractId: string; name: string }[];
}

export interface Protocol {
  domain: string;
  contracts: number;
  setups: Setup[];
}

export interface Bucket {
  key: string;
  label: string;
  count: number;
}

export interface EcosystemReport {
  title: string;
  createdAt: string;
  list: { source: string; commit: string; listed: number; withDomain: number };
  ledgerRange: [number, number];
  contracts: number;
  unread: number;
  /** Contracts whose code can be replaced. */
  replaceable: number;
  /** Of those: the simulation proved who starts or makes the change. */
  proven: number;
  /** Domains with at least one replaceable contract. */
  protocolsReplaceable: number;
  /** Domains where a single signature is enough to replace the code of at least one contract at once. */
  protocolsOneSignature: number;
  /** Domains where every replaceable contract has a proven waiting time or a timelock contract in between. */
  protocolsAllWait: number;
  protocols: Protocol[];
  byAnswer: Bucket[];
  interfaceProtocol: Bucket[];
  /** Contracts with their own Wasm, by what is known about its source. */
  bySource: Bucket[];
}

/** The group a contract's answer belongs to. Live reports use it too, so both pages agree. */
export function kindOf(
  r: Pick<
    MainnetRow,
    'kind' | 'codeCanChange' | 'basis' | 'signer' | 'approvalFn' | 'preparedFn' | 'delaySeconds'
  >,
): AnswerKind {
  if (r.kind === 'stellar_asset') return 'network';
  if (r.codeCanChange === 'no') return 'fixed';
  if (r.basis !== 'simulation') return 'unproven';
  if (r.signer.some((s) => s.type === 'contract')) return 'contract';
  if (r.signer.some((s) => s.type === 'multisig')) return 'several';
  // Others may have to approve this upgrade, or it only finishes one that is already prepared.
  // Neither shows that one signature is enough in general, so neither is counted as that.
  if (r.approvalFn || (r.preparedFn && r.delaySeconds === undefined)) return 'other';
  if (r.signer.some((s) => s.type === 'single_key'))
    return r.delaySeconds === undefined ? 'one_signature' : 'one_signature_wait';
  return 'other';
}

const waits = (r: MainnetRow) =>
  !r.skipsDelay &&
  (r.delaySeconds !== undefined ||
    r.behindDelaySeconds !== undefined ||
    r.signer.some((s) => s.contractKind === 'timelock'));

const ANSWER: Record<AnswerKind, string> = {
  one_signature: 'One signature, at once',
  one_signature_wait: 'One signature, after a wait',
  several: 'Several signatures',
  contract: 'Through another contract',
  other: 'Other: approvals, a prepared upgrade or an inactive account',
  unproven: 'Can change, signer not proven',
  fixed: 'Nobody: the code is fixed',
  network: 'Only the network (built-in asset contract)',
};
const SOURCE: Record<SourceProof['status'], string> = {
  verified: 'Proven by a signed build',
  declared: 'Named by the code, not proven',
  unchecked: 'Named, but the proof could not be checked',
  none: 'Not named',
};
/** Order of concern, used to sort protocols and setups. */
const RANK = Object.keys(ANSWER) as AnswerKind[];

/** The list has both matrixdock.com and www.matrixdock.com; that is one project. */
const projectOf = (r: MainnetRow) => r.domain.replace(/^www\./, '');

function build(): EcosystemReport {
  const rows = mainnet.rows as MainnetRow[];
  const byDomain = new Map<string, MainnetRow[]>();
  for (const r of rows) {
    const domain = projectOf(r);
    byDomain.set(domain, [...(byDomain.get(domain) ?? []), r]);
  }

  const protocols = [...byDomain].map(([domain, xs]): Protocol => {
    const setups = new Map<string, Setup>();
    for (const r of xs) {
      const kind = kindOf(r);
      const answer = kind === 'fixed' || kind === 'network' ? ANSWER[kind] : r.changedBy;
      const s = setups.get(answer) ?? { answer, kind, proven: r.basis === 'simulation', contracts: [] };
      s.contracts.push({ contractId: r.contractId, name: r.name });
      setups.set(answer, s);
    }
    return {
      domain,
      contracts: xs.length,
      setups: [...setups.values()].sort(
        (a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind) || b.contracts.length - a.contracts.length,
      ),
    };
  });
  const first = (p: Protocol) => RANK.indexOf(p.setups[0]!.kind);
  protocols.sort(
    (a, b) => first(a) - first(b) || b.contracts - a.contracts || a.domain.localeCompare(b.domain),
  );

  const replaceable = rows.filter((r) => r.codeCanChange !== 'no');
  const withReplaceable = [...byDomain.values()].filter((xs) => xs.some((r) => r.codeCanChange !== 'no'));
  const kinds = rows.map(kindOf);
  const versions = [
    ...new Set(rows.flatMap((r) => (r.interfaceProtocol !== undefined ? [r.interfaceProtocol] : []))),
  ].sort((a, b) => a - b);
  const ledgers = rows.map((r) => r.asOfLedger);
  return {
    title: 'State of Soroban upgrade powers, December 2026',
    createdAt: mainnet.createdAt,
    list: mainnet.list,
    ledgerRange: [Math.min(...ledgers), Math.max(...ledgers)],
    contracts: rows.length,
    unread: mainnet.unread.length,
    replaceable: replaceable.length,
    proven: replaceable.filter((r) => r.basis === 'simulation').length,
    protocolsReplaceable: withReplaceable.length,
    protocolsOneSignature: withReplaceable.filter((xs) => xs.some((r) => kindOf(r) === 'one_signature'))
      .length,
    protocolsAllWait: withReplaceable.filter((xs) => xs.filter((r) => r.codeCanChange !== 'no').every(waits))
      .length,
    protocols,
    byAnswer: RANK.map((k) => ({ key: k, label: ANSWER[k], count: kinds.filter((x) => x === k).length })),
    interfaceProtocol: versions.map((v) => ({
      key: String(v),
      label: `Protocol ${v}`,
      count: rows.filter((r) => r.interfaceProtocol === v).length,
    })),
    bySource: (Object.keys(SOURCE) as SourceProof['status'][]).map((k) => ({
      key: k,
      label: SOURCE[k],
      count: rows.filter((r) => r.source === k).length,
    })),
  };
}

const ROWS = new Map((mainnet.rows as MainnetRow[]).map((r) => [r.contractId, r]));

/** The name StellarExpert's public directory gives a mainnet contract. */
export function directoryName(contractId: string): string | undefined {
  return ROWS.get(contractId)?.name;
}

/** Contracts with the same answer share one entry, which keeps the map small enough to be part of the page. */
function answerOf(r: MainnetRow): Answer {
  const kind = kindOf(r);
  const signer = r.signer[0];
  const wait = waitOf(r, kind);
  return {
    by: r.changedBy,
    kind,
    ...(wait ? { wait } : {}),
    ...(signer?.required && signer.total ? { required: signer.required, total: signer.total } : {}),
  };
}

/** The waiting time of a timelock that a role can pass by. The report page says the same. */
export const SKIPPED = 'None (the timelock can be skipped)';

function waitOf(r: MainnetRow, kind: AnswerKind): string | undefined {
  if (r.codeCanChange === 'no') return undefined;
  if (r.skipsDelay) return SKIPPED;
  const named = waitIn(r.changedBy);
  if (named) return `About ${named}`;
  if (r.behindDelaySeconds !== undefined) return `About ${formatDelay(r.behindDelaySeconds)} (timelock)`;
  // "a timelock contract (5 min delay)" or "(delay of 12 ledgers, about 1 min)"
  const timelock = /timelock contract \((?:delay of [^)]*about )?(\d+ \w+)/.exec(r.changedBy)?.[1];
  if (timelock) return `About ${timelock} (timelock)`;
  return kind === 'one_signature' || kind === 'several' ? 'None' : 'Not known';
}

/** The recorded answer for a contract in the mainnet report: shown at once, while the live read runs. */
export function recordedVerdict(
  contractId: string,
  name: string,
): { verdict: Verdict; asOfLedger: number } | undefined {
  const r = ROWS.get(contractId);
  if (!r) return undefined;
  const signer = r.signer[0] && shortId(r.signer[0].address);
  return { verdict: verdictFrom(answerOf(r), name, r.upgradeFn, signer), asOfLedger: r.asOfLedger };
}

/** Every contract of the report, for the map on the home page. */
export function mapData(): MapData {
  const list = (values: string[]) => [...new Set(values)];
  const domains = buildEcosystemReport().protocols.map((p) => p.domain);
  const rows = [...ROWS.values()].map((r) => ({
    r,
    answer: JSON.stringify(answerOf(r)),
    signer: r.signer[0] ? shortId(r.signer[0].address) : '',
    fn: r.upgradeFn ?? '',
  }));
  const answers = list(rows.map((x) => x.answer));
  const signers = list(rows.map((x) => x.signer));
  const fns = list(rows.map((x) => x.fn));
  return {
    domains,
    answers: answers.map((a) => JSON.parse(a) as Answer),
    signers,
    fns,
    rows: rows.map(({ r, answer, signer, fn }) => [
      r.contractId,
      r.name,
      domains.indexOf(projectOf(r)),
      answers.indexOf(answer),
      signers.indexOf(signer),
      fns.indexOf(fn),
      r.asOfLedger,
    ]),
  };
}

let cached: EcosystemReport | undefined;
export const buildEcosystemReport = (): EcosystemReport => (cached ??= build());
