import type { Metadata } from 'next';
import { oneKeyCount, ProjectFolds } from '@/components/project-rows';
import { Code, Lead, PageHead, Section } from '@/components/ui';
import { Words } from '@/components/words';
import { ledger, utc } from '@/lib/format';
import { type Bucket, buildEcosystemReport } from '@/lib/report';
import { UPGRADE_CHECK } from '@/lib/upgrade-check';
import { type AnswerKind, toneOf } from '@/lib/verdict';

export const metadata: Metadata = {
  title: 'State of Soroban upgrade powers',
  description:
    'Who can replace the code of named Soroban contracts on Stellar mainnet, proven by simulating each upgrade.',
};

export default function ReportPage() {
  const r = buildEcosystemReport();
  const projects = [...r.protocols].sort((a, b) => oneKeyCount(b) - oneKeyCount(a));
  const directory = `${r.list.source}/tree/${r.list.commit}/accounts`;
  return (
    <>
      <PageHead title={r.title} wide>
        <Lead>
          We simulated an upgrade on {r.contracts} named contracts from {r.protocols.length} projects, to see
          whose signature the network asks for. Nothing was signed or sent.
        </Lead>
        <dl className="in-left mt-[clamp(32px,4.4vw,64px)] grid [--d:300ms] [--far:12vw] grid-cols-2 gap-x-8 gap-y-8 border-t-2 border-current pt-6 lg:grid-cols-4">
          <Stat value={r.protocolsOneSignature} of={r.protocolsReplaceable}>
            projects where one key is enough
          </Stat>
          <Stat value={r.protocolsAllWait} of={r.protocolsReplaceable}>
            projects where every upgrade waits
          </Stat>
          <Stat value={r.replaceable} of={r.contracts}>
            contracts with replaceable code
          </Stat>
          <Stat value={r.proven} of={r.replaceable}>
            of those, with a proven signer
          </Stat>
        </dl>
      </PageHead>

      <div className="pad">
        <Section
          id="answers-title"
          title="What it takes to rewrite the code"
          aside="Counted per contract, so large projects weigh more here."
        >
          <Bars
            buckets={r.byAnswer}
            total={r.contracts}
            fill={(key) => FILL[toneOf(key as AnswerKind, '')]}
          />
        </Section>

        <section aria-labelledby="projects-title" className="pb-[clamp(28px,3.4vw,52px)]">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2 border-t border-line pb-8 pt-[clamp(28px,3.4vw,52px)]">
            <h2 id="projects-title" data-anim="" className="display type-2">
              <Words text="Every project" />
            </h2>
            <p className="max-w-[44ch] text-ink-2">
              One dot is one contract. Yellow needs one key, a ring can’t change, and grey is everything in
              between. Open a project to see its contracts.
            </p>
          </div>
          <ProjectFolds projects={projects} />
        </section>

        <UpgradeCheck />

        <Section
          id="source-title"
          title="Where the code comes from"
          aside="GitHub’s signature proves which code was built, not that it is safe."
        >
          <Bars buckets={r.bySource} total={sum(r.bySource)} />
        </Section>
        <Section
          id="interface-title"
          title="How recent the code is"
          aside="The protocol version each contract was built for. The network runs protocol 30."
        >
          <Bars buckets={r.interfaceProtocol} total={sum(r.interfaceProtocol)} />
        </Section>

        <div id="method" className="scroll-mt-6">
          <Section id="method-title" title="Method">
            <ul className="list-disc space-y-2.5 pl-5">
              <li>
                The list is not ours: it is every contract in{' '}
                <a className="link" href={directory} target="_blank" rel="noreferrer">
                  StellarExpert’s public directory
                </a>{' '}
                that has a web domain, {r.list.withDomain} of {r.list.listed}. Names and domains are the
                directory’s.
              </li>
              <li>
                Who can replace the code is <strong className="font-bold">proven by simulation</strong>:
                Keyholder calls the contract’s own upgrade function through RPC{' '}
                <Code>simulateTransaction</Code>, with the code hash that is already live. It counts as proof
                only if the node reports the code as replaced, or the call stores the new code or a future
                time for it.
              </li>
              <li>
                When the function takes a caller, each role holder is tried and compared with an address that
                has no role.
              </li>
              <li>
                The real upgrades come from the network’s own <Code>executable_update</Code> events. The
                transaction shows who signed, or which contracts called each other.
              </li>
              <li>
                Account signers and thresholds come from Horizon. Soroban asks for the medium threshold.
              </li>
              <li>
                Run it yourself: <Code>pnpm report:mainnet</Code>. It takes about four minutes and needs no
                key.
              </li>
            </ul>
          </Section>
          <Section id="limits-title" title="Limits">
            <ul className="list-disc space-y-2.5 pl-5">
              <li>
                This describes the contracts on that list, not all of Stellar. The list includes old, test and
                unused deployments.
              </li>
              <li>
                “1 key” means one signature on the ledger. An off-chain setup behind that key, such as MPC or
                a custodian, is not visible.
              </li>
              <li>
                A waiting time is the one the contract applies now. It may have ways to change or skip it,
                such as an emergency mode.
              </li>
              <li>
                Where a contract collects approvals, the proof covers who can start an upgrade, not how many
                must approve it.
              </li>
              <li>
                When another contract has to sign, Keyholder follows it up to three steps. A step counts as
                proven only if a simulated call on that contract changes the inspected contract’s code, or
                stores that change to run later. How many signers a multisig needs is what the multisig itself
                says. Otherwise it says “likely” or “could not read”.
              </li>
              <li>
                No safety score. A fact here is not an accusation; each project can explain its choices.
              </li>
            </ul>
          </Section>
        </div>
        <p className="border-t border-line py-8 text-ink-2">
          Mainnet ledgers {ledger(r.ledgerRange[0])}–{ledger(r.ledgerRange[1])}, read {utc(r.createdAt)}.{' '}
          <a className="link" href="/api/report">
            All data as JSON
          </a>
        </p>
      </div>
    </>
  );
}

const sum = (buckets: Bucket[]) => buckets.reduce((n, b) => n + b.count, 0);

function Stat({ value, of, children }: { value: number; of: number; children: React.ReactNode }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-2 max-w-[24ch]">{children}</dt>
      <dd className="display type-1 tabular-nums">
        {value}
        <span className="ml-2 font-sans text-[19px] font-semibold tracking-normal">of {of}</span>
      </dd>
    </div>
  );
}

/** How the answers compare with upgrades that really happened. */
function UpgradeCheck() {
  const c = UPGRADE_CHECK;
  return (
    <Section
      id="check-title"
      title="Checked against real upgrades"
      aside={`Every upgrade on mainnet in the ${c.days} days before ${utc(c.createdAt)}, in ${c.contracts} contracts.`}
    >
      <p className="display type-1 tabular-nums">
        {c.same}
        <span className="ml-2 font-sans text-[19px] font-semibold tracking-normal">of {c.upgrades}</span>
      </p>
      <p className="mt-3 max-w-[52ch] text-[21px] leading-snug">
        went through the one address that Keyholder names.
      </p>
      <ul className="mt-6 max-w-[84ch] list-disc space-y-2.5 pl-5">
        <li>
          {c.byAccount} were signed by the account that Keyholder names, and {c.byItself} by smart wallets
          that changed their own code.
        </li>
        <li>
          {c.byContract} were made by contracts, and the contract that Keyholder names was on the way to the
          upgrade call. For {c.runBySame === c.byContract ? 'all' : c.runBySame} of them it also names the
          keys behind that contract, and one of those keys started the transaction.
          {c.runContracts === 1 && ' All of these went through the same multisig.'}
        </li>
        <li>
          {c.different === 0 ? 'In none' : `In ${c.different}`} did Keyholder name another address. For{' '}
          {c.notProven} it says that the signer is not proven.
        </li>
        <li>
          Keyholder read each contract after its upgrade, not before. Run it yourself:{' '}
          <Code>pnpm upgrades:check</Code>.
        </li>
      </ul>
    </Section>
  );
}

const FILL = {
  hot: 'bg-hot in-data-[theme=light]:ring-[1.5px] in-data-[theme=light]:ring-inset in-data-[theme=light]:ring-night',
  mid: 'bg-ink-3',
  off: 'ring-2 ring-inset ring-line-strong',
};

function Bars({
  buckets,
  total,
  fill = () => FILL.mid,
}: {
  buckets: Bucket[];
  total: number;
  fill?: (key: string) => string;
}) {
  const shown = buckets.filter((b) => b.count > 0);
  const max = Math.max(...shown.map((b) => b.count));
  return (
    <ul className="flex flex-col gap-5">
      {shown.map((b, i) => (
        <li key={b.key}>
          <p className="flex items-baseline justify-between gap-4">
            <span className="font-semibold">{b.label}</span>
            <span className="shrink-0 tabular-nums">
              {b.count} <span className="text-ink-2">of {total}</span>
            </span>
          </p>
          <div
            aria-hidden="true"
            className={`in-wipe mt-1.5 h-5 min-w-5 rounded-full ${fill(b.key)}`}
            style={{ width: `${(b.count / max) * 100}%`, '--i': i } as React.CSSProperties}
          />
        </li>
      ))}
    </ul>
  );
}
