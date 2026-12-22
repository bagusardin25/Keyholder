import {
  CAPABILITY_IMPORTS,
  type Capability,
  type ContractReport,
  type Control,
  type Controller,
  describeControl,
  describeSigners,
  explorerUrl,
  type Fn,
  formatDelay,
  HOST_FUNCTION_NAMES,
  mainHolder,
  type Power,
  type PreparedUpgrade,
  provenPaths,
  SDF_STANDARDS_URL,
  type SourceProof,
  short,
  type UpgradeProof,
} from '@keyholder/analyzer';
import { BadgeCheck } from 'lucide-react';
import { bytes, ledger, utc } from '@/lib/format';
import type { ReportSource } from '@/lib/inspect';
import { verdictOf } from '@/lib/verdict-report';
import { CopyButton } from './copy-button';
import { CustodyLine, type CustodyNode } from './custody-line';
import { Identicon } from './identicon';
import { Checking } from './report-skeleton';
import { Code, Fold, Mono, Notice, Section, StatusMarks, StatusTag, Tag, type Tone } from './ui';
import { VerdictBand } from './verdict-band';

export function ReportView({
  report,
  source,
  name,
  fallbackReason,
  checking = false,
  still = false,
}: {
  report: ContractReport;
  source: ReportSource;
  name?: string | undefined;
  /** Why a recording is shown instead of a live read. */
  fallbackReason?: string | undefined;
  /** True while the live read is still running and this recording stands in for it. */
  checking?: boolean;
  /** True when a recorded answer was on this page just before, so nothing comes in twice. */
  still?: boolean;
}) {
  const title =
    name ?? report.builtin?.asset?.split(':')[0] ?? report.fixture?.name.split(/[:,]/)[0] ?? 'this contract';
  const functions = report.code?.functions ?? report.builtin?.functions ?? [];
  const privileged = functions.filter((f) => f.privileged).length;
  return (
    <article aria-label={`Report for ${report.contractId}`}>
      <VerdictBand
        as="h1"
        head
        className="min-h-svh"
        still={still}
        verdict={verdictOf(report, title)}
        asOf={`Ledger ${ledger(report.asOfLedger)}, ${source}`}
        above={
          <>
            <ReportId network={report.network} contractId={report.contractId}>
              {report.fixture && <Tag tone="solid">Demo fixture</Tag>}
              {report.source?.status === 'verified' && (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <BadgeCheck aria-hidden="true" className="size-5" /> Verified source
                </span>
              )}
            </ReportId>
            {checking && <Checking>Recorded answer. Checking it on the live ledger…</Checking>}
          </>
        }
      />
      <div className="pad">
        <Notices report={report} source={source} checking={checking} reason={fallbackReason} />
        <Section id="path-title" title="How a change happens">
          <p className="max-w-[58ch] text-[21px] leading-snug">{report.summary.headline}</p>
          <p className="mt-3 text-ink-2">{BASIS[report.summary.basis]}</p>
        </Section>
        <div data-anim="" className="flex flex-col gap-8 pb-[clamp(28px,3.4vw,52px)]">
          {custodyPaths(report).map((p) => (
            <CustodyLine key={p.label} label={p.label} nodes={p.nodes} />
          ))}
        </div>
        {report.proofs.length > 0 && <ProofFold proofs={report.proofs} />}
        {report.controllers.length > 0 && (
          <ControllerFold controllers={report.controllers} network={report.network} />
        )}
        {report.powers.length > 0 && <HolderFold report={report} />}
        {report.source && <SourceFold source={report.source} />}
        <Fold
          title="SDF security standards"
          answer={<StatusMarks statuses={report.standards.map((s) => s.status)} />}
        >
          <Checklist
            items={report.standards.map((s) => ({
              id: s.id,
              status: s.status,
              title: s.requirement,
              detail: s.because,
              more: (
                <>
                  “{s.quote}”{' '}
                  <a className="link" href={SDF_STANDARDS_URL} target="_blank" rel="noreferrer">
                    SDF, {s.sourceHeading}
                  </a>
                </>
              ),
            }))}
          />
        </Fold>
        <Fold
          title="Recent network changes"
          answer={<StatusMarks statuses={report.readiness.map((c) => c.status)} />}
        >
          <Checklist
            items={report.readiness.map((c) => ({
              id: c.id,
              status: c.status,
              title: c.cap ? `${c.title} (${c.cap})` : c.title,
              detail: c.detail,
              more: c.evidence.map((e) => (
                <a key={e.url} className="link mr-4" href={e.url} target="_blank" rel="noreferrer">
                  {e.label}
                </a>
              )),
            }))}
          />
        </Fold>
        <Fold
          title="What the code can do"
          answer={`${functions.length} function${functions.length === 1 ? '' : 's'}, ${privileged} privileged`}
        >
          <CodeDetail report={report} functions={functions} />
        </Fold>
        <Fold title="Storage" answer={`${report.instance.storageKeys.length} keys in the instance entry`}>
          <StorageDetail report={report} />
        </Fold>
        <Fold title="Check it yourself" answer="Links, and the report as JSON">
          <EvidenceDetail report={report} />
        </Fold>
      </div>
    </article>
  );
}

/** The line above the answer: which contract this is. */
export function ReportId({
  network,
  contractId,
  children,
}: {
  network: ContractReport['network'];
  contractId: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2">
      <Mono value={contractId} />
      <a
        className="link"
        href={explorerUrl(network, 'contract', contractId)}
        target="_blank"
        rel="noreferrer"
      >
        StellarExpert
      </a>
      {network === 'testnet' && <span className="font-semibold">Testnet</span>}
      {children}
    </div>
  );
}

function Notices({
  report,
  source,
  checking,
  reason,
}: {
  report: ContractReport;
  source: ReportSource;
  checking: boolean;
  reason: string | undefined;
}) {
  const stale = source === 'recorded' && !checking;
  if (!stale && !report.notes.length && !report.prepared) return null;
  return (
    <div className="flex flex-col gap-3 py-8">
      {stale && (
        <Notice title={`Recorded on ${utc(report.fetchedAt)}`}>
          {reason} This is real analyzer output that was saved earlier. Reload to read the ledger again.
        </Notice>
      )}
      {report.notes.length > 0 && (
        <Notice tone="warn" title="What Keyholder could not read">
          <ul className="list-disc pl-5">
            {report.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Notice>
      )}
      {report.prepared && <PreparedNotice prepared={report.prepared} />}
    </div>
  );
}

/** The contract names new code in its storage that it does not run yet. */
function PreparedNotice({ prepared }: { prepared: PreparedUpgrade }) {
  return (
    <Notice tone="warn" title="New code is prepared">
      The storage of this contract names code that it does not run yet, <Code>{prepared.wasmHash}</Code>
      {prepared.notBefore !== undefined &&
        `. The time stored next to it is ${utc(new Date(prepared.notBefore * 1000).toISOString())}`}
      .
    </Notice>
  );
}

const BASIS: Record<ContractReport['summary']['basis'], string> = {
  simulation: 'Proven by simulating the upgrade on the live contract. Nothing was signed or sent.',
  storage: 'Read from role names in storage. The simulation did not prove it.',
  bytecode: 'Read from the code itself.',
  none: 'This could not be determined.',
};

/** One entry inside an open row: a label on the left, its content on the right. */
function Entry({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="split gap-y-2.5 border-t border-line py-5 first:border-t-0 first:pt-0">
      <div>{label}</div>
      <div className="min-w-0 max-w-[84ch]">{children}</div>
    </li>
  );
}

const SOURCE_TITLE: Record<SourceProof['status'], string> = {
  verified: 'Built from public source code, proven',
  declared: 'Names a source, without proof',
  none: 'The code does not say',
  unchecked: 'Names a source that could not be checked',
};

function SourceFold({ source }: { source: SourceProof }) {
  return (
    <Fold title="Where the code comes from" answer={SOURCE_TITLE[source.status]}>
      <ul>
        <Entry
          label={
            source.repo && (
              <Code>
                {source.repo}
                {source.commit && ` @ ${source.commit.slice(0, 7)}`}
                {source.ref && ` (${source.ref})`}
              </Code>
            )
          }
        >
          <p>{source.detail}</p>
          {source.evidence.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
              {source.evidence.map((e) => (
                <a key={e.url} className="link" href={e.url} target="_blank" rel="noreferrer">
                  {e.label}
                </a>
              ))}
            </p>
          )}
        </Entry>
      </ul>
    </Fold>
  );
}

const PROOF_STATUS: Record<UpgradeProof['status'], { label: string; tone: Tone }> = {
  proven: { label: 'Proven', tone: 'solid' },
  anyone: { label: 'Open to anyone', tone: 'hot' },
  not_proven: { label: 'Not proven', tone: 'quiet' },
};

/** Each simulated call, what the node answered, and the envelope to run it again. */
function ProofFold({ proofs }: { proofs: UpgradeProof[] }) {
  const gave = (p: UpgradeProof) => p.status !== 'not_proven';
  const proven = proofs.filter(gave).length;
  const sorted = [...proofs].sort((a, b) => Number(gave(b)) - Number(gave(a)));
  return (
    <Fold
      title="What the simulation showed"
      answer={`${proven} of ${proofs.length} simulated call${proofs.length === 1 ? '' : 's'} gave proof`}
    >
      <p className="mb-6 max-w-[84ch] text-ink-2">
        {proofs[0]?.owner
          ? 'This contract stores no code, so Keyholder called its CAP-85 owner in a simulation, with the code hash that is already live.'
          : 'Keyholder called the contract’s own upgrade function in a simulation, with the code hash that is already live.'}
      </p>
      <ul>
        {sorted.map((p, i) => (
          <Entry
            key={`${p.fn}-${i}`}
            label={<Tag tone={PROOF_STATUS[p.status].tone}>{PROOF_STATUS[p.status].label}</Tag>}
          >
            <p className="font-bold">
              <Code>{p.fn}()</Code>
              {p.status === 'proven' && (
                <>
                  {' '}
                  needs {describeSigners(p.signers)}
                  {p.delaySeconds !== undefined && <> and waits about {formatDelay(p.delaySeconds)}</>}
                </>
              )}
            </p>
            <p className="mt-1">{p.detail}</p>
            {p.txXdr && <RunAgain xdr={p.txXdr} />}
          </Entry>
        ))}
      </ul>
    </Fold>
  );
}

const CONTROLLER_BASIS: Record<Controller['basis'], { label: string; tone: Tone }> = {
  simulation: { label: 'Proven', tone: 'solid' },
  getters: { label: 'Self-reported', tone: 'outline' },
  storage: { label: 'Not proven', tone: 'quiet' },
  none: { label: 'Not readable', tone: 'quiet' },
};

const runBy = (c: Controller) =>
  c.basis === 'none'
    ? 'Keyholder could not read who runs it'
    : `${c.basis === 'storage' ? 'Likely run' : 'Run'} by ${c.by}`;

/** When a contract has to sign: who runs that contract, one step after another. */
function ControllerFold({
  controllers,
  network,
}: {
  controllers: Controller[];
  network: ContractReport['network'];
}) {
  return (
    <Fold title="Who runs the contract that signs" answer={runBy(controllers.at(-1)!)}>
      <p className="mb-6 max-w-[84ch] text-ink-2">
        A contract signs only when someone calls it. Keyholder simulates such calls to see whose signature
        makes it change the inspected contract’s code. Where that shows nothing, it reads what the contract
        stores or reports, and says so.
      </p>
      <ol>
        {controllers.map((c) => (
          <Entry
            key={c.contractId}
            label={<Tag tone={CONTROLLER_BASIS[c.basis].tone}>{CONTROLLER_BASIS[c.basis].label}</Tag>}
          >
            <Mono value={c.contractId} avatar href={explorerUrl(network, 'contract', c.contractId)} />
            <p className="mt-1 font-bold">
              {runBy(c)}
              {c.delaySeconds !== undefined && `, and waits about ${formatDelay(c.delaySeconds)}`}
            </p>
            <p className="mt-1">{c.detail}</p>
            {c.signers.length > 0 && (
              <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                {c.signers.map((s) => (
                  <Mono
                    key={s.address}
                    value={s.address}
                    avatar
                    href={explorerUrl(network, s.address.startsWith('C') ? 'contract' : 'account', s.address)}
                  />
                ))}
              </p>
            )}
            {c.txXdr && <RunAgain xdr={c.txXdr} />}
          </Entry>
        ))}
      </ol>
    </Fold>
  );
}

/** Hands over the unsigned transaction, so a reader can repeat the simulation. */
function RunAgain({ xdr }: { xdr: string }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-ink-2">
      Run it again: copy the unsigned transaction
      <CopyButton value={xdr} label="Copy transaction XDR" />
      and paste it into{' '}
      <a
        className="link"
        href="https://lab.stellar.org/endpoints/rpc/simulate-transaction"
        target="_blank"
        rel="noreferrer"
      >
        simulateTransaction in Stellar Lab
      </a>
    </p>
  );
}

function HolderFold({ report }: { report: ContractReport }) {
  const proven = provenPaths(report.proofs);
  const upgraders = new Set(proven.flatMap((p) => p.signers.map((s) => s.address)));
  const turnedAway = new Set(proven.flatMap((p) => p.rejectedCallers));
  const n = new Set(report.powers.map((p) => p.address)).size;
  return (
    <Fold title="Who holds a role" answer={`${n} role holder${n === 1 ? '' : 's'} found on the ledger`}>
      <ul>
        {report.powers.map((h) => (
          <Entry
            key={`${h.address}|${h.foundAt}`}
            label={
              <>
                <p className="font-bold first-letter:uppercase">{h.role.replaceAll('_', ' ')}</p>
                <p className="text-ink-2">
                  {h.storage}, <Code>{h.foundAt}</Code>
                </p>
                {upgraders.has(h.address) ? (
                  <p className="mt-1 font-bold">Signs upgrades</p>
                ) : (
                  turnedAway.has(h.address) && <p className="mt-1">Turned away as upgrader</p>
                )}
              </>
            }
          >
            <Holder power={h} />
          </Entry>
        ))}
      </ul>
    </Fold>
  );
}

function Holder({ power }: { power: Power }) {
  const c = power.control;
  return (
    <>
      <Mono value={power.address} avatar {...(power.evidence[0] ? { href: power.evidence[0].url } : {})} />
      <p className="mt-1">
        <span className="font-bold">{capitalize(describeControl(c))}.</span> {'reason' in c && c.reason}
        {'note' in c && c.note}
      </p>
      <SignerList control={c} />
      {power.evidence.length > 1 && (
        <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {power.evidence.slice(1).map((e) => (
            <a key={e.url} href={e.url} target="_blank" rel="noreferrer" className="link">
              {e.label}
            </a>
          ))}
        </p>
      )}
    </>
  );
}

function SignerList({ control }: { control: Control }) {
  // For a single signer, the sentence above already says everything.
  if (!('signers' in control) || !control.signers || control.signers.length < 2) return null;
  const t = control.thresholds;
  return (
    <table className="mt-3 w-full max-w-[720px] text-left">
      <caption className="pb-1.5 text-left text-ink-2">
        {control.signers.length} signers
        {t && `, thresholds low ${t.low}, medium ${t.med}, high ${t.high}. Soroban uses the medium one.`}
      </caption>
      <thead className="sr-only">
        <tr>
          <th>Signer</th>
          <th>Weight</th>
        </tr>
      </thead>
      <tbody>
        {control.signers.map((s) => (
          <tr key={s.key} className="border-t border-line">
            <td className="py-1.5 font-mono text-[16px]">
              <span className="inline-flex min-w-0 items-center gap-2.5">
                {s.type === 'ed25519_public_key' && <Identicon value={s.key} size={18} />}
                <span title={s.key}>{short(s.key)}</span>
                {s.type !== 'ed25519_public_key' && <span className="text-ink-2">({s.type})</span>}
              </span>
            </td>
            <td className="py-1.5 text-right tabular-nums">weight {s.weight}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Builds the custody lines shown under the answer. */
function custodyPaths(r: ContractReport): { label: string; nodes: CustodyNode[] }[] {
  const holders = r.powers.filter(
    (p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner',
  );
  const holderNodes = (): CustodyNode[] => {
    const h = mainHolder(r) ?? holders[0];
    if (!h)
      return [
        {
          kicker: 'Holder',
          title: 'Not found in storage',
          sub: 'instance + probed persistent keys',
          tone: 'stop',
        },
      ];
    return [
      {
        kicker: `${h.role.replaceAll('_', ' ')} · ${h.foundAt}`,
        title: short(h.address),
        mono: true,
        address: h.address,
      },
      {
        kicker: 'Who signs',
        title: capitalize(describeControl(h.control)),
        tone: h.control.type === 'locked' ? 'stop' : 'end',
      },
    ];
  };
  const fnsLabel = (fns: Fn[]) => {
    const names = fns.map((f) => `${f.name}()`);
    return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
  };
  const signerNodes = (p: UpgradeProof): CustodyNode[] =>
    p.signers.flatMap((s) => [
      { kicker: 'Has to sign', title: short(s.address), mono: true, address: s.address },
      {
        kicker: 'Who signs',
        title: capitalize(describeControl(s.control)),
        tone:
          s.control.type === 'locked'
            ? ('stop' as const)
            : s.control.type === 'contract' && r.controllers.length
              ? ('default' as const)
              : ('end' as const),
      },
      ...(s.control.type === 'contract'
        ? r.controllers.map((c) => ({
            kicker: c.basis === 'storage' ? 'Likely run by' : 'Run by',
            title: c.basis === 'none' ? 'Not readable' : capitalize(c.by),
            tone:
              c === r.controllers.at(-1)
                ? c.basis === 'none'
                  ? ('stop' as const)
                  : ('end' as const)
                : ('default' as const),
          }))
        : []),
    ]);
  const out: { label: string; nodes: CustodyNode[] }[] = [];

  if (r.executable.kind === 'stellar_asset') {
    out.push({
      label: 'Code',
      nodes: [
        { kicker: 'Executable', title: 'Stellar Asset Contract', sub: 'implemented by the network itself' },
        {
          kicker: 'Can it be replaced?',
          title: 'Only by a protocol upgrade',
          sub: 'validators vote on network upgrades',
          tone: 'stop',
        },
      ],
    });
    const fns = r.builtin?.functions.filter((f) => f.privileged) ?? [];
    out.push({
      label: 'Asset admin powers',
      nodes: [{ kicker: 'Admin functions', title: fnsLabel(fns), mono: true }, ...holderNodes()],
    });
    return out;
  }

  if (r.executable.kind === 'external_ref') {
    const owner = holders.find((h) => h.role === 'external_ref_owner');
    const proven = provenPaths(r.proofs)[0];
    out.push({
      label: 'Code reference (CAP-85)',
      nodes: [
        { kicker: 'This contract', title: short(r.contractId), mono: true, sub: 'stores no code of its own' },
        {
          kicker: 'Executable reference',
          title: `tag "${r.executable.tag}"`,
          sub: `owner ${short(r.executable.owner)}`,
        },
        ...(proven
          ? [
              {
                kicker: 'Rewrites the tag',
                title: `${proven.fn}()`,
                mono: true,
                sub: 'on the owner, for every contract that follows it',
              },
              ...signerNodes(proven),
            ]
          : [
              {
                kicker: 'Who rewrites the tag',
                title: owner ? capitalize(describeControl(owner.control)) : 'Owner contract',
                tone: 'end' as const,
              },
            ]),
      ],
    });
    return out;
  }

  const code = r.code;
  if (!code) return out;
  const direct = code.upgradePaths.filter((p) => p.via === 'direct');
  const started = provenPaths(r.proofs).filter((p) => p.step === 'propose');
  for (const p of started) {
    out.push({
      label: 'Starting an upgrade, from the simulation',
      nodes: [
        { kicker: 'Exported function', title: `${p.fn}()`, mono: true },
        {
          kicker: 'Effect',
          title:
            p.delaySeconds !== undefined
              ? `Scheduled about ${formatDelay(p.delaySeconds)} ahead`
              : 'Recorded, code unchanged',
          sub: 'the code does not change in this call',
        },
        ...signerNodes(p),
      ],
    });
  }
  if (started.length) return out;
  for (const p of (direct.length ? direct : code.upgradePaths).slice(0, 3)) {
    const proof = r.proofs.find((x) => x.fn === p.fn && x.step === 'replace');
    const ids = CAPABILITY_IMPORTS[p.capability as Capability];
    const id = ids.find((x) => code.imports.includes(x)) ?? ids[0] ?? '';
    out.push({
      label: `Upgrade path${p.via === 'indirect' ? ' (only through an indirect call)' : ''}`,
      nodes: [
        { kicker: 'Exported function', title: `${p.fn}()`, mono: true },
        {
          kicker: `Host call ${id}`,
          title: HOST_FUNCTION_NAMES[id] ?? id,
          mono: true,
          sub:
            p.capability === 'replace_code'
              ? 'replaces this contract’s Wasm'
              : 'moves onto a fleet reference',
        },
        ...(proof?.status === 'anyone'
          ? [
              {
                kicker: 'Authorization',
                title: 'Nobody has to sign',
                sub: 'the simulated call replaced the code',
                tone: 'alert' as const,
              },
            ]
          : proof?.status === 'proven'
            ? signerNodes(proof)
            : p.authCheckReachable
              ? holderNodes()
              : [
                  {
                    kicker: 'Authorization',
                    title: 'No auth check reachable',
                    sub: 'from this function, including indirect calls',
                    tone: 'alert' as const,
                  },
                ]),
      ],
    });
  }
  if (!code.upgradePaths.length) {
    out.push({
      label: 'Code',
      nodes: [
        {
          kicker: 'Wasm',
          title: short(code.wasmHash),
          mono: true,
          sub: `${bytes(code.sizeBytes)} · protocol ${code.interfaceProtocol ?? '?'}`,
        },
        {
          kicker: 'Can it be replaced?',
          title: 'No code-changing host call',
          sub: 'no l.6 or l.j import in the bytecode',
          tone: 'stop',
        },
      ],
    });
  }
  const otherPrivileged = code.functions.filter(
    (f) =>
      f.privileged && !f.reaches.includes('replace_code') && !f.reaches.includes('switch_to_external_ref'),
  );
  if (otherPrivileged.length && holders.length) {
    out.push({
      label: 'Other privileged functions',
      nodes: [
        {
          kicker: `${otherPrivileged.length} function${otherPrivileged.length === 1 ? '' : 's'}`,
          title: fnsLabel(otherPrivileged),
          mono: true,
        },
        ...holderNodes(),
      ],
    });
  }
  return out;
}

function Checklist({
  items,
}: {
  items: {
    id: string;
    status: React.ComponentProps<typeof StatusTag>['status'];
    title: string;
    detail: string;
    more: React.ReactNode;
  }[];
}) {
  return (
    <ul>
      {items.map((x) => (
        <Entry key={x.id} label={<StatusTag status={x.status} />}>
          <p className="font-bold">{x.title}</p>
          <p className="mt-1">{x.detail}</p>
          <div className="mt-1 text-[16px] text-ink-2">{x.more}</div>
        </Entry>
      ))}
    </ul>
  );
}

const CAP_LABEL: Record<Capability, string> = {
  replace_code: 'Replace own code',
  switch_to_external_ref: 'Switch to fleet reference',
  create_executable_tag: 'Write fleet code tag',
  deploy_contract: 'Deploy contracts',
  require_auth: 'Check authorization',
  verify_ml_dsa: 'Verify ML-DSA signatures',
};

function CodeDetail({ report, functions }: { report: ContractReport; functions: Fn[] }) {
  const code = report.code;
  return (
    <>
      {code ? (
        <div className="split gap-y-8">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
            <dt className="text-ink-2">Wasm hash</dt>
            <dd className="flex items-center gap-1 font-mono text-[16px]" title={code.wasmHash}>
              {short(code.wasmHash)} <CopyButton value={code.wasmHash} />
            </dd>
            <dt className="text-ink-2">Size</dt>
            <dd>{bytes(code.sizeBytes)}</dd>
            <dt className="text-ink-2">Interface</dt>
            <dd>protocol {code.interfaceProtocol ?? 'unknown'}</dd>
            <dt className="text-ink-2">soroban-sdk</dt>
            <dd>{code.sdkVersion ?? 'not declared'}</dd>
            <dt className="text-ink-2">Rust</dt>
            <dd>{code.rustVersion ?? 'not declared'}</dd>
            <dt className="text-ink-2">Call graph</dt>
            <dd>{code.callGraphComplete ? 'decoded' : 'not decoded (imports only)'}</dd>
          </dl>
          <div>
            <p>The code can use the host capabilities in solid labels. It has no call for the others.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(CAP_LABEL) as Capability[]).map((c) => (
                <li key={c}>
                  <Tag tone={code.capabilities[c] ? 'solid' : 'outline'} className="max-sm:text-[14px]">
                    <span className={code.capabilities[c] ? '' : 'text-ink-2 line-through'}>
                      {CAP_LABEL[c]}
                    </span>
                    <span className="font-mono font-normal">{CAPABILITY_IMPORTS[c].join('/')}</span>
                  </Tag>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        report.builtin && (
          <p className="max-w-[84ch]">
            Stellar Asset Contracts have no Wasm. The functions below are the{' '}
            <a className="link" href={report.builtin.docs.url} target="_blank" rel="noreferrer">
              documented interface
            </a>
            .
          </p>
        )
      )}
      <FunctionList functions={functions} />
    </>
  );
}

function FunctionList({ functions }: { functions: Fn[] }) {
  const sorted = [...functions].sort((a, b) => a.name.localeCompare(b.name));
  const privileged = sorted.filter((f) => f.privileged);
  const others = sorted.filter((f) => !f.privileged);
  const signature = (f: Fn) => `${f.name}(${f.inputs.map((i) => `${i.name}: ${i.type}`).join(', ')})`;
  return (
    <>
      {privileged.length > 0 && (
        <>
          <h3 className="mb-3 mt-10 font-bold">Privileged functions</h3>
          <ul className="border-b border-line">
            {privileged.map((f) => (
              <li
                key={f.name}
                className="grid grid-cols-1 gap-x-10 gap-y-1 border-t border-line py-2.5 lg:grid-cols-[3fr_2fr]"
              >
                <Code>{signature(f)}</Code>
                <span className="text-ink-2">{f.privileged?.reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {others.length > 0 && (
        <>
          <h3 className="mb-2 mt-10 font-bold">Other functions</h3>
          <p className="max-w-[110ch] text-ink-2">
            {others.map((f, i) => (
              <span key={f.name} title={signature(f)}>
                {i > 0 && ', '}
                <Code>{f.name}</Code>
              </span>
            ))}
          </p>
        </>
      )}
    </>
  );
}

function StorageDetail({ report }: { report: ContractReport }) {
  const refs = report.instance.references;
  return (
    <div className="split gap-y-8">
      <div>
        <h3 className="font-bold">Keys</h3>
        <ul className="mt-2">
          {report.instance.storageKeys.map((k) => (
            <li key={k}>
              <Code>{k}</Code>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-ink-2">
          Last changed at ledger {ledger(report.instance.lastModifiedLedger)}
          {report.instance.liveUntilLedger !== undefined &&
            `, live until ledger ${ledger(report.instance.liveUntilLedger)}`}
          .
        </p>
      </div>
      <div>
        <h3 className="font-bold">Other addresses in storage</h3>
        <p className="mt-1 max-w-[84ch] text-ink-2">
          {refs.length
            ? 'Their keys do not look like a role, so they are not counted as powers.'
            : 'There are none.'}
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {refs.map((r) => (
            <li key={`${r.address}|${r.foundAt}`} className="flex min-w-0 flex-wrap items-center gap-x-4">
              <Code>{r.foundAt}</Code>
              <span className="flex items-center gap-1.5 font-mono text-[16px]">
                <Identicon value={r.address} size={18} />
                <a
                  className="link"
                  href={explorerUrl(
                    report.network,
                    r.address.startsWith('G') ? 'account' : 'contract',
                    r.address,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  title={r.address}
                >
                  {short(r.address)}
                </a>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function EvidenceDetail({ report }: { report: ContractReport }) {
  return (
    <ul className="flex flex-col gap-2">
      {report.evidence.map((e) => (
        <li key={e.url}>
          <a className="link" href={e.url} target="_blank" rel="noreferrer">
            {e.label}
          </a>
        </li>
      ))}
      <li>
        <a className="link" href={`/api/contracts/${report.network}/${report.contractId}`}>
          This report as JSON
        </a>
      </li>
      <li className="mt-2 text-ink-2">
        Read through <Code>{report.rpcUrl}</Code> on {utc(report.fetchedAt)} with analyzer{' '}
        {report.analyzerVersion}, on protocol {report.networkProtocol}.
      </li>
    </ul>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
