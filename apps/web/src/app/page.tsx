import {
  type ContractReport,
  type Control,
  describeSigners,
  formatDelay,
  mainHolder,
  provenPaths,
} from '@keyholder/analyzer';
import { ArrowRight, ArrowUp } from 'lucide-react';
import Link from 'next/link';
import { CliCard } from '@/components/cli-card';
import { ContractForm } from '@/components/contract-form';
import { type ExampleChip, ExampleChips, HeroCaption, HeroStageHud } from '@/components/hero-examples';
import { OrbitKeys } from '@/components/orbit-keys';
import { InspectJump, OutroStage } from '@/components/outro';
import { PageRail, type RailSection } from '@/components/page-rail';
import { ReportView } from '@/components/report-view';
import { Reveal } from '@/components/reveal';
import { SceneCanvas } from '@/components/scene/scene-canvas';
import { SceneStage } from '@/components/scene/scene-stage';
import { ScrollFill } from '@/components/scroll-fill';
import { ScrollStory, type StoryChapter } from '@/components/scroll-story';
import { SmoothScroll } from '@/components/smooth-scroll';
import { ArrowLink, Code } from '@/components/ui';
import { ledger, shortId } from '@/lib/format';
import { EXAMPLES, labelFor, recordedReport } from '@/lib/recorded';
import { buildEcosystemReport } from '@/lib/report';
import { heroExampleFrom, sceneDataFrom } from '@/lib/scene-data';

const PREVIEW_ID = 'CALFCZ4TY2CLHDHNJWCZX6JKYGUPV7P3GNQ3UVABXNE5JCV2E774APUM';

/** The recorded answer, short enough for a chip: "1 key", "2 of 3 keys, after 3 days", "fixed code". */
function chipTag(report: ContractReport): string {
  const { codeCanChange, changedBy } = report.summary;
  return codeCanChange === 'yes' ? changedBy : codeCanChange === 'no' ? 'fixed code' : codeCanChange;
}

const HOST_CALL = {
  replace_code: 'update_current_contract_wasm',
  switch_to_external_ref: 'update_current_contract_executable_ref',
} as const;
const M = ({ children }: { children: React.ReactNode }) => (
  <span className="font-mono text-[12.5px] text-ink">{children}</span>
);

/** Sections of this page, in order, for the rail on the right edge. Each `id` is set on its section below. */
const RAIL: RailSection[] = [
  { id: 'inspect', label: 'Inspect' },
  { id: 'example', label: 'Example report' },
  { id: 'why', label: 'Why' },
  { id: 'reads', label: 'Three reads' },
  { id: 'cli', label: 'CLI' },
  { id: 'start', label: 'Start' },
];

type SignerSet = Extract<Control, { type: 'multisig' | 'single_key' }>;

/** The three reads, each with what it found in the example report (no invented numbers). */
function storyChapters(
  report: ContractReport,
  label: string,
  signers: SignerSet | undefined,
): StoryChapter[] {
  const fns = report.code?.functions ?? [];
  const privileged = fns.filter((f) => f.privileged).length;
  const path = report.code?.upgradePaths[0];
  const holder = report.powers.find((p) => p.control === signers);
  const proof = provenPaths(report.proofs)[0];
  const count = (s: string) => report.standards.filter((x) => x.status === s).length;
  const notMet = report.standards.filter((x) => x.status === 'not_met').map((x) => x.id.replace(/-/g, ' '));
  return [
    {
      id: 'bytecode',
      kicker: 'bytecode',
      title: 'Can the code change?',
      body: (
        <>
          It walks the Wasm call graph from every exported function to the host calls that replace code (
          <M>update_current_contract_wasm</M>, CAP-85 executable references) and to <M>require_auth</M>.
        </>
      ),
      example: (
        <>
          <span className="text-ink">{label}:</span> {fns.length} exported functions, {privileged} look
          privileged.{' '}
          {path ? (
            <>
              <M>{path.fn}()</M> reaches <M>{HOST_CALL[path.capability]}</M>
              {path.authCheckReachable
                ? ', with a require_auth check reachable.'
                : ', with no require_auth check reachable.'}
            </>
          ) : (
            'No export reaches a host call that replaces code.'
          )}
        </>
      ),
    },
    {
      id: 'keys',
      kicker: 'simulation + accounts',
      title: 'Whose signature does it take?',
      body: (
        <>
          It simulates the upgrade on the live contract and reads which address the network asks to sign, and
          whether the change waits first. Then it reads how many of that account’s signers reach the medium
          threshold Soroban uses. Nothing is signed or sent.
        </>
      ),
      example:
        proof && holder ? (
          <>
            <span className="text-ink">{label}:</span> the simulated <M>{proof.fn}()</M> asked for{' '}
            <M>{shortId(holder.address)}</M>.{' '}
            <span className="text-accent">That takes {describeSigners(proof.signers)}</span>
            {proof.delaySeconds !== undefined
              ? `, and the change waits about ${formatDelay(proof.delaySeconds)}.`
              : proof.step === 'replace'
                ? ', and the code changed in the same call.'
                : '.'}
          </>
        ) : holder && signers ? (
          <>
            <span className="text-ink">{label}:</span> {holder.storage} key <M>{holder.foundAt}</M> holds{' '}
            <M>{shortId(holder.address)}</M>.{' '}
            <span className="text-accent">
              {signers.required} of its {signers.total} signers
            </span>{' '}
            reach the medium threshold ({signers.thresholds.med}).
          </>
        ) : (
          <>
            <span className="text-ink">{label}:</span> no signer set found.
          </>
        ),
    },
    {
      id: 'standards',
      kicker: 'standards + readiness',
      title: 'What does it mean?',
      body: (
        <>
          Each finding maps to a line of SDF’s DeFi security standards and to Protocol 28–30 changes (fleet
          upgrades, muxed W addresses), with a link to check it yourself. There is no overall score.
        </>
      ),
      example: (
        <>
          <span className="text-ink">{label}:</span>{' '}
          <span className="whitespace-nowrap text-met">✓ {count('met')} met</span> ·{' '}
          <span className="text-fail">
            ✗ {count('not_met')} not met{notMet.length > 0 ? ` (${notMet.join(', ')})` : ''}
          </span>{' '}
          · <span className="whitespace-nowrap text-unknown">? {count('unknown')} unknown</span> ·{' '}
          <span className="whitespace-nowrap">– {count('n/a')} n/a</span>
        </>
      ),
    },
  ];
}

export default function InspectPage() {
  const preview = recordedReport('mainnet', PREVIEW_ID);
  const previewLabel = labelFor('mainnet', PREVIEW_ID);
  const isSignerSet = (c: Control | undefined): c is SignerSet =>
    c?.type === 'multisig' || c?.type === 'single_key';
  const mainControl = preview && mainHolder(preview)?.control;
  const signerSet = isSignerSet(mainControl)
    ? mainControl
    : preview?.powers.map((p) => p.control).find(isSignerSet);
  const sceneData = preview ? sceneDataFrom(preview) : null;
  const exampleName = previewLabel?.label ?? 'Example contract';
  const orbit = signerSet ? (
    <OrbitKeys required={signerSet.required} total={signerSet.total} className="size-full" />
  ) : null;

  /* Every example chip carries the orbit and caption for its own recorded report. */
  const chips: ExampleChip[] = EXAMPLES.flatMap((e) => {
    const report = recordedReport(e.network, e.contractId);
    if (!report) return [];
    return [
      {
        href: `/contract/${e.network}/${e.contractId}`,
        tag: chipTag(report),
        warn: e.codeCanChange === 'yes',
        example: heroExampleFrom(report, e.label),
      },
    ];
  });
  const baseIndex = Math.max(
    0,
    chips.findIndex((c) => c.example.contractId === PREVIEW_ID),
  );
  const heroExamples = chips.map((c) => c.example);

  const eco = buildEcosystemReport();
  const stats = [
    {
      label: 'Code can be replaced',
      count: eco.replaceable,
      of: eco.contracts,
      note: 'contracts with a function that swaps the Wasm',
    },
    {
      label: 'Signer proven',
      count: eco.proven,
      of: eco.replaceable,
      note: 'of those, a simulated upgrade showed whose signature it takes',
    },
    {
      label: 'One signature is enough',
      count: eco.protocolsOneSignature,
      of: eco.protocolsReplaceable,
      note: 'projects where one key can replace a contract’s code at once',
    },
  ];

  return (
    <>
      {sceneData && <SceneCanvas data={sceneData} />}
      <SmoothScroll />
      <PageRail sections={RAIL} />
      <div className="relative z-10 mx-auto max-w-[1120px] px-4 sm:px-6">
        {/* Ultra-subtle 3-line architectural column guides behind content (desktop). */}
        <div
          aria-hidden="true"
          className="grid-guides pointer-events-none absolute inset-y-0 inset-x-4 -z-10 hidden sm:inset-x-6 lg:block"
        />

        <section
          id="inspect"
          className="grid grid-cols-1 gap-6 pb-8 pt-4 sm:gap-10 sm:pt-16 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center lg:pt-9"
        >
          <div className="min-w-0">
            <p className="eyebrow inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
              Soroban upgrade powers, proven by simulation
            </p>
            <h1 className="mt-3 font-display text-[38px] font-semibold leading-[1.02] tracking-[-0.035em] text-ink sm:text-[54px] lg:text-[66px] lg:tracking-[-0.04em]">
              Who can change <span className="text-accent">this contract?</span>
            </h1>
            <p className="mt-4 max-w-[52ch] text-[16px] text-ink-2">
              Paste a contract ID. Keyholder simulates an upgrade on the live contract, without signing or
              sending anything, and shows whose signature the network asks for, how many keys that takes, and
              how long the change has to wait.
            </p>
            <div className="mt-7">
              <ContractForm />
            </div>
            <div className="mt-1">
              <p className="text-[13px] text-ink-2">
                Or try a real mainnet contract
                <span className="hidden [@media(hover:hover)]:lg:inline">
                  {' '}
                  (point at one to see its key state &amp; orbit)
                </span>
                :
              </p>
              <ExampleChips items={chips} baseIndex={baseIndex} />
            </div>
          </div>
          {signerSet && preview && (
            <figure className="order-first mx-auto w-full max-w-[480px] lg:order-none">
              <SceneStage
                id="hero"
                className="mx-auto h-[188px] w-full sm:h-[260px] lg:viewfinder lg:aspect-square lg:h-auto"
                fallback={orbit}
              >
                <HeroStageHud examples={heroExamples} baseIndex={baseIndex} />
                <p
                  aria-hidden="true"
                  className="stage-drag-hint pointer-events-none absolute bottom-2.5 right-3 hidden font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-3 transition-opacity duration-300 lg:block"
                >
                  drag to orbit
                </p>
              </SceneStage>
              <figcaption className="mt-3 hidden min-h-[4.6em] text-center font-mono text-[12px] leading-relaxed text-ink-3 lg:block">
                <HeroCaption examples={heroExamples} baseIndex={baseIndex} />
              </figcaption>
            </figure>
          )}
        </section>

        {preview && (
          <section id="example" aria-label="Example report" className="scroll-mt-20 pb-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] text-ink-2">
                Example report: real analyzer output for {previewLabel?.label ?? 'a mainnet contract'}
              </p>
              <ArrowLink href={`/contract/mainnet/${PREVIEW_ID}`} className="text-[13px]">
                Read it live, with code and readiness
              </ArrowLink>
            </div>
            <ReportView
              report={preview}
              source="recorded"
              compact
              {...(previewLabel ? { label: previewLabel.label } : {})}
            />
          </section>
        )}

        <section
          id="why"
          aria-labelledby="why-title"
          className="section-rule mt-20 scroll-mt-16 border-t border-line pt-12"
        >
          <p className="eyebrow">Why read the keys</p>
          <h2
            id="why-title"
            className="mt-4 max-w-[930px] font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[44px] sm:leading-[1.06]"
          >
            <ScrollFill
              parts={[
                { text: 'If a contract’s code can be replaced,' },
                { text: 'someone holds the key.', accent: true },
                {
                  text: 'Role names in storage only suggest who. Keyholder runs the upgrade in a simulation and sees who has to sign.',
                },
              ]}
            />
          </h2>
          <Reveal className="relative mt-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -top-6 h-40 -z-10 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_srgb,var(--color-accent)_8%,transparent),transparent)] sm:-inset-x-6"
            />
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card bg-line ring-1 ring-line lg:grid-cols-4">
              <div className="bg-surface p-4 sm:p-5">
                <dt className="eyebrow">Contracts read</dt>
                <dd className="mt-3 font-display text-[44px] font-semibold leading-none tracking-[-0.04em] text-ink tabular-nums sm:text-[58px]">
                  {eco.contracts}
                </dd>
                <dd className="mt-3 text-[12.5px] leading-snug text-ink-2">
                  from {eco.protocols.length} projects, mainnet ledgers {ledger(eco.ledgerRange[0])}–
                  {ledger(eco.ledgerRange[1])}
                </dd>
              </div>
              {stats.map((s) => (
                <div key={s.label} className="bg-surface p-4 sm:p-5">
                  <dt className="eyebrow">{s.label}</dt>
                  <dd className="mt-3 font-display text-[44px] font-semibold leading-none tracking-[-0.04em] text-accent tabular-nums sm:text-[58px]">
                    {s.count}
                    <span className="ml-1.5 font-mono text-[13px] font-normal tracking-normal text-ink-2">
                      of {s.of}
                    </span>
                  </dd>
                  <dd
                    aria-hidden="true"
                    className="mt-3 h-1 overflow-hidden rounded-full bg-paper ring-1 ring-inset ring-line"
                  >
                    <span
                      className="stat-bar-fill block h-full rounded-full bg-mark"
                      style={{ width: `${s.of ? (s.count / s.of) * 100 : 0}%` }}
                    />
                  </dd>
                  <dd className="mt-2.5 text-[12.5px] leading-snug text-ink-2">{s.note}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[13px] text-ink-2">
              Every contract with a web domain in StellarExpert’s public directory, not all of Stellar.{' '}
              <ArrowLink href="/report">Every project, and the method, in Report</ArrowLink>
            </p>
          </Reveal>
        </section>

        {preview && (
          <ScrollStory
            id="reads"
            heading={
              <div>
                <p className="eyebrow">How Keyholder reads a contract</p>
                <h2
                  id="how-title"
                  className="mt-4 font-display text-[28px] font-semibold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[44px]"
                >
                  Three reads of one <span className="text-accent">real contract</span>
                </h2>
                <p className="mt-3 max-w-[62ch] text-[15px] text-ink-2">
                  Scroll to follow what the analyzer did with the {exampleName} on mainnet. Every node in the
                  scene is a fact from that report: functions, the role holder, its signers, the standards
                  lines.
                </p>
              </div>
            }
            chapters={storyChapters(preview, exampleName, signerSet)}
            caption={`${exampleName} · mainnet ledger ${ledger(preview.asOfLedger)} · recorded`}
            fallback={orbit}
          />
        )}

        <section
          id="cli"
          aria-labelledby="cli-title"
          className="section-rule mt-12 grid grid-cols-1 scroll-mt-16 gap-6 border-t border-line pt-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center"
        >
          <Reveal className="min-w-0">
            <p className="eyebrow">CLI · same analyzer</p>
            <h2
              id="cli-title"
              className="mt-4 font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[36px]"
            >
              The same report in your terminal&nbsp;and&nbsp;CI
            </h2>
            <p className="mt-3 text-[14px] text-ink-2">
              The web app and the CLI call one library, <Code>packages/analyzer</Code>. Add{' '}
              <Code>--json</Code> for machine-readable output.
            </p>
            <p className="mt-3 text-[13px] text-ink-3">
              Upgrading your own contract? <Code>keyholder diff</Code> lists the powers a new Wasm adds. Also
              on the web in{' '}
              <Link className="link" href="/diff">
                Diff
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={120} className="min-w-0">
            <CliCard />
          </Reveal>
        </section>

        <section
          id="start"
          aria-labelledby="start-title"
          className="section-rule mt-20 scroll-mt-16 border-t border-line pb-2 pt-10 text-center"
        >
          {signerSet && (
            <OutroStage
              className="mx-auto h-[34svh] max-h-[340px] min-h-[220px] w-full max-w-[540px]"
              fallback={orbit}
            />
          )}
          <p className="eyebrow mt-5">Read-only · no wallet · mainnet and testnet</p>
          <h2
            id="start-title"
            className="mx-auto mt-3 max-w-[15ch] font-display text-[38px] font-semibold leading-[1.02] tracking-[-0.035em] text-ink sm:text-[64px] sm:tracking-[-0.04em]"
          >
            <ScrollFill
              parts={[{ text: 'Read the keys' }, { text: 'before you trust the code.', accent: true }]}
              start="top 92%"
              end="bottom 72%"
            />
          </h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <InspectJump targetId="inspect" className="btn btn-primary">
              Inspect a contract <ArrowUp aria-hidden="true" className="size-4" />
            </InspectJump>
            <Link href="/report" className="btn btn-secondary">
              See the {eco.contracts}-contract report <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
