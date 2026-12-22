import {
  atOnceThrough,
  CAPABILITY_IMPORTS,
  type Capability,
  type ContractReport,
  type Control,
  type Controller,
  chainDelay,
  describeControl,
  describeSigners,
  explorerUrl,
  type Fn,
  formatDelay,
  HOST_FUNCTION_NAMES,
  mainHolder,
  type Power,
  type PreparedUpgrade,
  proposalDelay,
  provenPaths,
  SDF_STANDARDS_URL,
  type SourceProof,
  short,
  type UpgradeProof,
} from '@keyholder/analyzer';
import { BadgeCheck, Database, ExternalLink, FileCode2, FlaskConical, HelpCircle } from 'lucide-react';
import { bytes, ledger, utc } from '@/lib/format';
import type { ReportSource } from '@/lib/inspect';
import { CopyButton } from './copy-button';
import { CustodyLine, type CustodyNode } from './custody-line';
import { Identicon } from './identicon';
import { Code, Mono, Notice, SectionTitle, StatusTag, Tag, type Tone } from './ui';

export function ReportView({
  report,
  source,
  label,
  fallbackReason,
  eyebrow,
  compact = false,
}: {
  report: ContractReport;
  source: ReportSource;
  label?: string;
  fallbackReason?: string;
  /** Where this report sits, shown above its title on the contract page. */
  eyebrow?: React.ReactNode;
  /** Home-page preview: Powers + standards only, with a link to the full report. */
  compact?: boolean;
}) {
  return (
    <article className="flex animate-rise flex-col gap-4" aria-label={`Report for ${report.contractId}`}>
      <ReportHeader
        report={report}
        source={source}
        eyebrow={eyebrow}
        compact={compact}
        {...(label ? { label } : {})}
      />
      {source === 'recorded' && (
        <Notice
          title={`Recorded report, read at ledger ${ledger(report.asOfLedger)} (${utc(report.fetchedAt)})`}
        >
          {fallbackReason ?? 'This is real analyzer output saved earlier, not a live read.'} Open the live
          report to read the ledger again.
        </Notice>
      )}
      {report.notes.length > 0 && (
        <Notice tone="warn" title="What Keyholder could not read">
          <ul className="list-disc pl-4">
            {report.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Notice>
      )}
      {report.prepared && <PreparedNotice prepared={report.prepared} />}
      <PowersCard report={report} />
      {report.source && <SourceCard source={report.source} />}
      <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'lg:grid-cols-2'}`}>
        <StandardsCard report={report} />
        {!compact && <ReadinessCard report={report} />}
      </div>
      {!compact && (
        <>
          <CodeCard report={report} />
          <StorageCard report={report} />
          <EvidenceCard report={report} />
          <details className="card group">
            <summary className="cursor-pointer list-none px-5 py-3 text-[14px] font-medium text-ink-2 hover:text-ink">
              Raw report JSON <span className="font-normal">(what the API returns)</span>
            </summary>
            <pre className="max-h-[480px] overflow-auto border-t border-line px-5 py-4 font-mono text-[12px] leading-relaxed text-ink-2">
              {JSON.stringify(report, null, 2)}
            </pre>
          </details>
        </>
      )}
    </article>
  );
}

function ReportHeader({
  report,
  source,
  label,
  eyebrow,
  compact,
}: {
  report: ContractReport;
  source: ReportSource;
  label?: string;
  eyebrow?: React.ReactNode;
  compact: boolean;
}) {
  const kind =
    report.executable.kind === 'wasm'
      ? 'Wasm contract'
      : report.executable.kind === 'stellar_asset'
        ? 'Stellar Asset Contract'
        : 'CAP-85 external reference';
  const issuer = report.builtin?.asset?.split(':')[1];
  // On its own page this is the page title; inside the home page it is one section among others.
  const Title = compact ? 'h2' : 'h1';
  return (
    <header className="flex flex-col gap-3">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <div className="flex min-w-0 items-center gap-4">
        <span className="shrink-0 rounded-[12px] p-0.5 ring-1 ring-line">
          <Identicon value={report.contractId} size={compact ? 46 : 54} className="block" />
        </span>
        <div className="min-w-0">
          <Title className={compact ? 'text-[24px] font-semibold tracking-tight' : 'page-title'}>
            {label ?? report.builtin?.asset?.split(':')[0] ?? report.fixture?.name ?? 'Contract'}
            {issuer && (
              <span className="ml-2 font-mono text-[13px] font-normal tracking-normal text-ink-2">
                {short(issuer)}
              </span>
            )}
          </Title>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Mono value={report.contractId} />
            <a
              className="link inline-flex items-center gap-1 text-[13px]"
              href={explorerUrl(report.network, 'contract', report.contractId)}
              target="_blank"
              rel="noreferrer"
            >
              StellarExpert <ExternalLink aria-hidden="true" className="size-3" />
            </a>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
        {source === 'live' ? (
          <Tag tone="met" dot>
            Live read
          </Tag>
        ) : (
          <Tag tone="unknown" dot>
            Recorded
          </Tag>
        )}
        {report.fixture && <Tag tone="warn">Demo fixture</Tag>}
        {report.source?.status === 'verified' && (
          <Tag tone="met" Icon={BadgeCheck}>
            Verified source
          </Tag>
        )}
        <span>{report.network}</span>
        <span aria-hidden="true">·</span>
        <span>ledger {ledger(report.asOfLedger)}</span>
        <span aria-hidden="true">·</span>
        <span>protocol {report.networkProtocol}</span>
        <span aria-hidden="true">·</span>
        <span>{kind}</span>
      </div>
    </header>
  );
}

/** The contract names new code in its storage that it does not run yet. */
function PreparedNotice({ prepared }: { prepared: PreparedUpgrade }) {
  return (
    <Notice tone="warn" title="New code is prepared">
      The storage of this contract names code that it does not run yet,{' '}
      <span className="font-mono text-[12.5px] [overflow-wrap:anywhere]">{prepared.wasmHash}</span>
      {prepared.notBefore !== undefined &&
        `. The time stored next to it is ${utc(new Date(prepared.notBefore * 1000).toISOString())}`}
      .
    </Notice>
  );
}

/* ---------- Source ---------- */

const SOURCE_STATUS: Record<SourceProof['status'], { label: string; tone: Tone; title: string }> = {
  verified: { label: 'Proven', tone: 'met', title: 'Built from public source code' },
  declared: { label: 'Not proven', tone: 'unknown', title: 'Names a source, without proof' },
  none: { label: 'Not named', tone: 'unknown', title: 'The code does not say where it comes from' },
  unchecked: { label: 'Not checked', tone: 'unknown', title: 'Names a source that could not be checked' },
};

function SourceCard({ source }: { source: SourceProof }) {
  const status = SOURCE_STATUS[source.status];
  return (
    <section className="card" aria-labelledby="source-title">
      <SectionTitle
        id="source-title"
        eyebrow="Source"
        title={status.title}
        aside={<Tag tone={status.tone}>{status.label}</Tag>}
      />
      <div className="flex flex-col gap-2 px-5 py-4 text-[14px]">
        {source.repo && (
          <p className="font-mono text-[13px] [overflow-wrap:anywhere]">
            {source.repo}
            {source.commit && (
              <span className="text-ink-2">
                {' '}
                @ {source.commit.slice(0, 7)}
                {source.ref && ` (${source.ref})`}
              </span>
            )}
          </p>
        )}
        <p className="max-w-[80ch] text-ink-2">{source.detail}</p>
        {source.evidence.length > 0 && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {source.evidence.map((e) => (
              <a
                key={e.url}
                className="link inline-flex items-center gap-1"
                href={e.url}
                target="_blank"
                rel="noreferrer"
              >
                {e.label} <ExternalLink aria-hidden="true" className="size-3" />
              </a>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}

/* ---------- Powers ---------- */

const CODE_CHANGE: Record<ContractReport['summary']['codeCanChange'], string> = {
  yes: 'Yes',
  no: 'No',
  fleet: 'With its fleet (CAP-85)',
  unknown: 'Unknown',
};

const BASIS: Record<
  ContractReport['summary']['basis'],
  { label: string; tone: Tone; Icon: typeof Database }
> = {
  simulation: { label: 'Proven by simulating the upgrade', tone: 'met', Icon: FlaskConical },
  storage: { label: 'Read from role names in storage, not proven', tone: 'warn', Icon: Database },
  bytecode: { label: 'Read from the code itself', tone: 'unknown', Icon: FileCode2 },
  none: { label: 'Could not be determined', tone: 'unknown', Icon: HelpCircle },
};

/** How long an upgrade has to wait, in words. */
function waitingTime(report: ContractReport): string {
  if (report.summary.codeCanChange === 'no') return 'Not applicable';
  const delay = proposalDelay(report.proofs);
  if (delay !== undefined) return `About ${formatDelay(delay)}`;
  const proven = provenPaths(report.proofs);
  const timelock = proven
    .flatMap((p) => p.signers)
    .find((s) => s.control.type === 'contract' && s.control.delaySeconds !== undefined)?.control;
  const behind = timelock?.type === 'contract' ? timelock.delaySeconds : chainDelay(report.controllers);
  if (behind !== undefined) return `About ${formatDelay(behind)} (timelock)`;
  const byAccounts =
    proven.length > 0 &&
    proven.every((p) => p.step === 'replace' && p.signers.every((s) => s.control.type !== 'contract'));
  return byAccounts || atOnceThrough(report.proofs, report.controllers) ? 'None' : 'Not known';
}

function PowersCard({ report }: { report: ContractReport }) {
  const paths = custodyPaths(report);
  const holders = report.powers;
  const upgraders = new Set(provenPaths(report.proofs).flatMap((p) => p.signers.map((s) => s.address)));
  const turnedAway = new Set(provenPaths(report.proofs).flatMap((p) => p.rejectedCallers));
  return (
    <section className="card overflow-hidden" aria-labelledby="powers-title">
      <SectionTitle id="powers-title" eyebrow="Powers" title="Who can change this contract" />
      <div className="px-5 py-5">
        <p className="max-w-[56ch] font-display text-[21px] font-semibold leading-[1.3] tracking-[-0.02em] text-ink sm:text-[25px]">
          {report.summary.headline}
        </p>
        <p className="mt-3">
          <Tag tone={BASIS[report.summary.basis].tone} Icon={BASIS[report.summary.basis].Icon}>
            {BASIS[report.summary.basis].label}
          </Tag>
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[8px] border border-line bg-line sm:grid-cols-4">
          <Fact term="Code can change" value={CODE_CHANGE[report.summary.codeCanChange]} />
          <Fact term="Changed by" value={report.summary.changedBy} />
          <Fact term="Waiting time" value={waitingTime(report)} />
          <Fact
            term="Checked by"
            value={
              report.summary.basis === 'simulation'
                ? 'Simulation'
                : report.summary.basis === 'none'
                  ? 'Not checked'
                  : report.summary.basis === 'storage'
                    ? 'Storage only'
                    : 'Code'
            }
          />
        </dl>
        <div className="mt-6 flex flex-col gap-5">
          {paths.map((p, i) => (
            <CustodyLine key={p.label} label={p.label} nodes={p.nodes} index={i} />
          ))}
        </div>
      </div>
      {report.proofs.length > 0 && <ProofList proofs={report.proofs} />}
      {report.controllers.length > 0 && (
        <ControllerList controllers={report.controllers} network={report.network} />
      )}
      {holders.length > 0 && (
        <div className="border-t border-line">
          <h3 className="px-5 pt-4 text-[14px] font-semibold">Role holders found on the ledger</h3>
          <ul className="divide-y divide-line">
            {holders.map((h) => (
              <HolderRow
                key={`${h.address}|${h.foundAt}`}
                power={h}
                verdict={
                  upgraders.has(h.address) ? 'signs' : turnedAway.has(h.address) ? 'turned_away' : undefined
                }
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div className="bg-surface px-3 py-2.5">
      <dt className="text-[12px] text-ink-2">{term}</dt>
      <dd className="mt-0.5 text-[14px] font-medium">{value}</dd>
    </div>
  );
}

const PROOF_STATUS: Record<UpgradeProof['status'], { label: string; tone: Tone }> = {
  proven: { label: 'Proven', tone: 'met' },
  anyone: { label: 'Open to anyone', tone: 'fail' },
  not_proven: { label: 'Not proven', tone: 'unknown' },
};

/** Each simulated call, what the node answered, and the envelope to run it again. */
function ProofList({ proofs }: { proofs: UpgradeProof[] }) {
  return (
    <div className="border-t border-line">
      <h3 className="px-5 pt-4 text-[14px] font-semibold">What the simulation showed</h3>
      <p className="px-5 pt-1 text-[13px] text-ink-2">
        {proofs[0]?.owner
          ? 'This contract stores no code, so Keyholder called its CAP-85 owner in a simulation, with the code hash that is already live.'
          : 'Keyholder called the contract’s own upgrade function in a simulation, with the code hash that is already live.'}{' '}
        Nothing was signed or sent.
      </p>
      <ul className="mt-2 divide-y divide-line">
        {proofs.map((p, i) => {
          const s = PROOF_STATUS[p.status];
          return (
            <li key={`${p.fn}-${i}`} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[140px_1fr]">
              <div>
                <Tag tone={s.tone}>{s.label}</Tag>
              </div>
              <div className="min-w-0 text-[14px]">
                <p className="font-medium [overflow-wrap:anywhere]">
                  <span className="font-mono text-[13px]">{p.fn}()</span>
                  {p.status === 'proven' && (
                    <>
                      {' '}
                      needs {describeSigners(p.signers)}
                      {p.delaySeconds !== undefined && <> and waits about {formatDelay(p.delaySeconds)}</>}
                    </>
                  )}
                </p>
                <p className="mt-0.5 text-ink-2">{p.detail}</p>
                {p.txXdr && <RunAgain xdr={p.txXdr} />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const CONTROLLER_BASIS: Record<Controller['basis'], { label: string; tone: Tone }> = {
  simulation: { label: 'Proven', tone: 'met' },
  getters: { label: 'Self-reported', tone: 'accent' },
  storage: { label: 'Not proven', tone: 'unknown' },
  none: { label: 'Not readable', tone: 'unknown' },
};

/** When a contract has to sign: who runs that contract, one step after another. */
function ControllerList({
  controllers,
  network,
}: {
  controllers: Controller[];
  network: ContractReport['network'];
}) {
  return (
    <div className="border-t border-line">
      <h3 className="px-5 pt-4 text-[14px] font-semibold">Who runs the contract that has to sign</h3>
      <p className="px-5 pt-1 text-[13px] text-ink-2">
        A contract signs only when someone calls it. Keyholder simulates such calls to see whose signature
        makes it change the inspected contract’s code. Where that shows nothing, it reads what the contract
        stores or reports, and says so.
      </p>
      <ol className="mt-2 divide-y divide-line">
        {controllers.map((c) => (
          <li
            key={c.contractId}
            className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[140px_minmax(0,1fr)]"
          >
            <div>
              <Tag tone={CONTROLLER_BASIS[c.basis].tone}>{CONTROLLER_BASIS[c.basis].label}</Tag>
            </div>
            <div className="min-w-0 text-[14px]">
              <Mono value={c.contractId} avatar href={explorerUrl(network, 'contract', c.contractId)} />
              <p className="mt-1 font-medium">
                {c.basis === 'none'
                  ? 'Keyholder could not read who runs it'
                  : `${c.basis === 'storage' ? 'Likely run' : 'Run'} by ${c.by}`}
                {c.delaySeconds !== undefined && `, and waits about ${formatDelay(c.delaySeconds)}`}
              </p>
              <p className="mt-0.5 text-ink-2">{c.detail}</p>
              {c.signers.length > 0 && (
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                  {c.signers.map((s) => (
                    <Mono
                      key={s.address}
                      value={s.address}
                      avatar
                      href={explorerUrl(
                        network,
                        s.address.startsWith('C') ? 'contract' : 'account',
                        s.address,
                      )}
                    />
                  ))}
                </p>
              )}
              {c.txXdr && <RunAgain xdr={c.txXdr} />}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Hands over the unsigned transaction, so a reader can repeat the simulation. */
function RunAgain({ xdr }: { xdr: string }) {
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-ink-2">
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

function HolderRow({ power, verdict }: { power: Power; verdict?: 'signs' | 'turned_away' | undefined }) {
  const c = power.control;
  return (
    <li className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[140px_1fr]">
      <div className="text-[13px]">
        <p className="font-medium capitalize">{power.role.replaceAll('_', ' ')}</p>
        <p className="text-ink-2">
          {power.storage} · <span className="font-mono text-[12px]">{power.foundAt}</span>
        </p>
        {verdict === 'signs' && <p className="mt-1 font-medium text-met">Signs upgrades</p>}
        {verdict === 'turned_away' && <p className="mt-1 text-ink-2">Turned away as upgrader</p>}
      </div>
      <div className="min-w-0">
        <Mono value={power.address} avatar {...(power.evidence[0] ? { href: power.evidence[0].url } : {})} />
        <p className="mt-1 text-[14px]">
          <span className="font-medium">{capitalize(describeControl(c))}</span>
          {'reason' in c && <span className="text-ink-2"> · {c.reason}</span>}
          {'note' in c && c.note && <span className="text-ink-2"> · {c.note}</span>}
        </p>
        {'signers' in c && c.signers && c.signers.length > 0 && <SignerList control={c} />}
        {power.evidence.length > 1 && (
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px]">
            {power.evidence.slice(1).map((e) => (
              <a key={e.url} href={e.url} target="_blank" rel="noreferrer" className="link">
                {e.label}
              </a>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}

function SignerList({ control }: { control: Control }) {
  if (!('signers' in control) || !control.signers) return null;
  const t = control.thresholds;
  return (
    <details className="mt-2 rounded-[8px] border border-line bg-paper/60 text-[13px]">
      <summary className="cursor-pointer px-3 py-2 text-ink-2 hover:text-ink">
        {control.signers.length} signer{control.signers.length === 1 ? '' : 's'}
        {t && (
          <>
            {' '}
            · thresholds low {t.low} / <strong className="font-medium text-ink">med {t.med}</strong> / high{' '}
            {t.high}
          </>
        )}
      </summary>
      <table className="w-full border-t border-line text-left">
        <thead className="text-[12px] text-ink-2">
          <tr>
            <th className="px-3 py-1.5 font-medium">Signer</th>
            <th className="px-3 py-1.5 text-right font-medium">Weight</th>
          </tr>
        </thead>
        <tbody>
          {control.signers.map((s) => (
            <tr key={s.key} className="border-t border-line">
              <td className="px-3 py-1.5 font-mono text-[12px]">
                <span className="inline-flex min-w-0 items-center gap-2">
                  {s.type === 'ed25519_public_key' && <Identicon value={s.key} size={14} />}
                  <span className="hidden sm:inline">{s.key}</span>
                  <span className="sm:hidden">{short(s.key)}</span>
                  {s.type !== 'ed25519_public_key' && <span className="text-ink-2">({s.type})</span>}
                </span>
              </td>
              <td className={`px-3 py-1.5 text-right tabular-nums ${s.weight === 0 ? 'text-ink-2' : ''}`}>
                {s.weight}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Builds the custody lines shown in the Powers card. */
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
          tone: 'muted',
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
        tone: h.control.type === 'locked' ? 'muted' : 'end',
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
            ? ('muted' as const)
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
                  ? ('muted' as const)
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

/* ---------- Standards ---------- */

function StandardsCard({ report }: { report: ContractReport }) {
  return (
    <section className="card" aria-labelledby="standards-title">
      <SectionTitle
        id="standards-title"
        eyebrow="SDF DeFi security standards"
        title="What the ledger shows, line by line"
        aside={<span className="text-[12.5px] text-ink-2">No overall score</span>}
      />
      <ul className="divide-y divide-line">
        {report.standards.map((s) => (
          <li key={s.id} className="flex gap-3 px-5 py-3.5">
            <StatusTag status={s.status} className="mt-0.5 w-[78px] justify-center" />
            <div className="min-w-0 text-[14px]">
              <p className="font-medium">{s.requirement}</p>
              <p className="text-ink-2">{s.because}</p>
              <p className="mt-1 text-[12.5px] text-ink-3">
                “{s.quote}” —{' '}
                <a className="link" href={SDF_STANDARDS_URL} target="_blank" rel="noreferrer">
                  SDF, {s.sourceHeading}
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Readiness ---------- */

function ReadinessCard({ report }: { report: ContractReport }) {
  return (
    <section className="card" aria-labelledby="readiness-title">
      <SectionTitle id="readiness-title" eyebrow="Readiness" title="How it meets recent network changes" />
      <ul className="divide-y divide-line">
        {report.readiness.map((c) => (
          <li key={c.id} className="flex gap-3 px-5 py-3.5">
            <StatusTag status={c.status} className="mt-0.5 w-[78px] justify-center" />
            <div className="min-w-0 text-[14px]">
              <p className="font-medium">
                {c.title}
                {c.cap && <span className="ml-2 font-mono text-[12px] font-normal text-ink-2">{c.cap}</span>}
              </p>
              <p className="text-ink-2">{c.detail}</p>
              {c.evidence.map((e) => (
                <a
                  key={e.url}
                  className="link mt-1 inline-block text-[12.5px]"
                  href={e.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {e.label}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Code ---------- */

const CAP_LABEL: Record<Capability, string> = {
  replace_code: 'Replace own code',
  switch_to_external_ref: 'Switch to fleet reference',
  create_executable_tag: 'Write fleet code tag',
  deploy_contract: 'Deploy contracts',
  require_auth: 'Check authorization',
  verify_ml_dsa: 'Verify ML-DSA signatures',
};

function CodeCard({ report }: { report: ContractReport }) {
  const code = report.code;
  const functions = code?.functions ?? report.builtin?.functions ?? [];
  return (
    <section className="card" aria-labelledby="code-title">
      <SectionTitle
        id="code-title"
        eyebrow="Code"
        title={code ? 'What the bytecode can do' : 'Built-in interface'}
      />
      {code ? (
        <div className="grid grid-cols-1 gap-5 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
            <dt className="text-ink-2">Wasm hash</dt>
            <dd className="min-w-0">
              <Mono value={code.wasmHash} />
            </dd>
            <dt className="text-ink-2">Size</dt>
            <dd>{bytes(code.sizeBytes)}</dd>
            <dt className="text-ink-2">Interface</dt>
            <dd>protocol {code.interfaceProtocol ?? 'unknown'}</dd>
            <dt className="text-ink-2">soroban-sdk</dt>
            <dd className="font-mono text-[13px]">{code.sdkVersion ?? 'not declared'}</dd>
            <dt className="text-ink-2">Rust</dt>
            <dd className="font-mono text-[13px]">{code.rustVersion ?? 'not declared'}</dd>
            <dt className="text-ink-2">Source</dt>
            <dd className="break-all font-mono text-[13px]">{code.sourceRepo ?? 'not declared'}</dd>
            <dt className="text-ink-2">Call graph</dt>
            <dd>{code.callGraphComplete ? 'decoded' : 'not decoded (imports only)'}</dd>
          </dl>
          <div>
            <p className="text-[13px] font-medium">Host capabilities in the import table</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(CAP_LABEL) as Capability[]).map((c) => (
                <li
                  key={c}
                  className={`rounded-[6px] px-2 py-1 text-[12.5px] ${code.capabilities[c] ? 'bg-ink text-surface' : 'text-ink-2 ring-1 ring-inset ring-line line-through decoration-ink-3/60'}`}
                >
                  {CAP_LABEL[c]}{' '}
                  <span className="font-mono opacity-80">{CAPABILITY_IMPORTS[c].join('/')}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12.5px] text-ink-2">
              Struck-through capabilities are absent from the import table, so the code cannot call them.
            </p>
          </div>
        </div>
      ) : (
        report.builtin && (
          <p className="px-5 pt-4 text-[14px] text-ink-2">
            Stellar Asset Contracts have no Wasm. Functions below are the documented interface (
            <a className="link" href={report.builtin.docs.url} target="_blank" rel="noreferrer">
              {report.builtin.docs.label}
            </a>
            ).
          </p>
        )
      )}
      <FunctionTable functions={functions} />
    </section>
  );
}

function FunctionTable({ functions }: { functions: Fn[] }) {
  const sorted = [...functions].sort(
    (a, b) => Number(Boolean(b.privileged)) - Number(Boolean(a.privileged)) || a.name.localeCompare(b.name),
  );
  return (
    <div className="overflow-x-auto border-t border-line">
      <table className="w-full min-w-[560px] text-left text-[13.5px]">
        <caption className="sr-only">Contract functions, privileged first</caption>
        <thead className="text-[12px] text-ink-2">
          <tr>
            <th className="px-5 py-2 font-medium">Function</th>
            <th className="px-3 py-2 font-medium">Why it matters</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((f) => (
            <tr key={f.name} className="border-t border-line align-top">
              <td className="px-5 py-2">
                <span className="font-mono text-[13px]">
                  {f.name}
                  <span className="text-ink-2">
                    ({f.inputs.map((i) => `${i.name}: ${i.type}`).join(', ')})
                  </span>
                </span>
              </td>
              <td className="px-3 py-2">
                {f.privileged ? (
                  <span>
                    <Tag tone="warn" className="mr-1.5">
                      Privileged
                    </Tag>
                    <span className="text-ink-2">{f.privileged.reason}</span>
                  </span>
                ) : (
                  <span className="text-ink-3">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Storage & evidence ---------- */

function StorageCard({ report }: { report: ContractReport }) {
  const refs = report.instance.references;
  return (
    <section className="card" aria-labelledby="storage-title">
      <SectionTitle id="storage-title" eyebrow="Storage" title="Instance entry" />
      <div className="grid grid-cols-1 gap-5 px-5 py-4 text-[13.5px] md:grid-cols-2">
        <div>
          <p className="font-medium">Keys ({report.instance.storageKeys.length})</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {report.instance.storageKeys.map((k) => (
              <li key={k}>
                <Code wrap>{k}</Code>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-ink-2">
            Last modified at ledger {ledger(report.instance.lastModifiedLedger)}
            {report.instance.liveUntilLedger !== undefined && (
              <> · live until ledger {ledger(report.instance.liveUntilLedger)}</>
            )}
          </p>
        </div>
        <div>
          <p className="font-medium">Other addresses in storage ({refs.length})</p>
          {refs.length ? (
            <ul className="mt-2 flex flex-col gap-1.5">
              {refs.map((r) => (
                <li key={`${r.address}|${r.foundAt}`} className="flex min-w-0 flex-wrap items-center gap-x-2">
                  <Code wrap>{r.foundAt}</Code>
                  <Mono
                    value={r.address}
                    avatar
                    href={explorerUrl(
                      report.network,
                      r.address.startsWith('G') ? 'account' : 'contract',
                      r.address,
                    )}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-ink-2">None.</p>
          )}
          <p className="mt-3 text-[12.5px] text-ink-2">
            Keys that do not look like a role (tokens, oracles, fee recipients) are listed here, not as
            powers.
          </p>
        </div>
      </div>
    </section>
  );
}

function EvidenceCard({ report }: { report: ContractReport }) {
  return (
    <section className="card" aria-labelledby="evidence-title">
      <SectionTitle id="evidence-title" eyebrow="Evidence" title="Check it yourself" />
      <ul className="flex flex-col gap-1.5 px-5 py-4 text-[13.5px]">
        {report.evidence.map((e) => (
          <li key={e.url}>
            <a className="link inline-flex items-center gap-1" href={e.url} target="_blank" rel="noreferrer">
              {e.label} <ExternalLink aria-hidden="true" className="size-3" />
            </a>
          </li>
        ))}
        <li className="text-ink-2">
          Read through <span className="font-mono text-[12.5px]">{report.rpcUrl}</span> at{' '}
          {utc(report.fetchedAt)} · analyzer {report.analyzerVersion}
        </li>
      </ul>
    </section>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
