import { type ContractReport, explorerUrl, SDF_STANDARDS_URL } from '@keyholder/analyzer';
import { BadgeCheck } from 'lucide-react';
import { custodyPaths } from '@/lib/custody';
import { ledger } from '@/lib/format';
import type { ReportSource } from '@/lib/inspect';
import { verdictOf } from '@/lib/verdict-report';
import { CustodyLine } from './custody-line';
import { CodeDetail } from './report/code-detail';
import { ControllerFold } from './report/controller-fold';
import { EvidenceDetail } from './report/evidence-detail';
import { HolderFold } from './report/holder-fold';
import { Notices } from './report/notices';
import { Checklist } from './report/parts';
import { ProofFold } from './report/proof-fold';
import { SourceFold } from './report/source-fold';
import { StorageDetail } from './report/storage-detail';
import { Checking } from './report-skeleton';
import { Fold, Mono, Section, StatusMarks, Tag } from './ui';
import { VerdictBand } from './verdict-band';

const BASIS: Record<ContractReport['summary']['basis'], string> = {
  simulation: 'Proven by simulating the upgrade on the live contract. Nothing was signed or sent.',
  storage: 'Read from role names in storage. The simulation did not prove it.',
  bytecode: 'Read from the code itself.',
  none: 'This could not be determined.',
};

/** The full report of one contract: the answer, the path to it, and every detail behind it. */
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
