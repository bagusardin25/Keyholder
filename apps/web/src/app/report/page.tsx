import type { Metadata } from 'next';
import Link from 'next/link';
import { Code, Page, PageHeader, SectionTitle, Tag, type Tone } from '@/components/ui';
import { ledger, shortId, utc } from '@/lib/format';
import { type Bucket, buildEcosystemReport, type Setup } from '@/lib/report';
import { UPGRADE_CHECK } from '@/lib/upgrade-check';

export const metadata: Metadata = {
  title: 'State of Soroban upgrade powers',
  description:
    'Who can replace the code of named Soroban contracts on Stellar mainnet, proven by simulating each upgrade.',
};

const TONE: Record<Setup['kind'], Tone> = {
  one_signature: 'warn',
  one_signature_wait: 'accent',
  several: 'met',
  contract: 'accent',
  other: 'unknown',
  unproven: 'unknown',
  fixed: 'outline',
  network: 'outline',
};
/** Links shown per answer; the rest is in the data file. */
const SHOWN = 3;

export default function ReportPage() {
  const r = buildEcosystemReport();
  const directory = `${r.list.source}/tree/${r.list.commit}/accounts`;
  return (
    <Page>
      <PageHeader
        eyebrow="Ecosystem report"
        title={r.title}
        meta={
          <>
            Mainnet ledgers {ledger(r.ledgerRange[0])}–{ledger(r.ledgerRange[1])} · read {utc(r.createdAt)} ·{' '}
            <a className="link" href="/api/report">
              data as JSON
            </a>
          </>
        }
      >
        Who can replace the code of {r.contracts} named mainnet contracts from {r.protocols.length} projects.
        Each upgrade was simulated on the live contract to see who has to sign it. Nothing was signed or sent.
      </PageHeader>

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-card bg-line ring-1 ring-line lg:grid-cols-4">
        <Stat
          label="One signature is enough"
          value={r.protocolsOneSignature}
          of={r.protocolsReplaceable}
          note="projects where one key can replace the code of at least one contract at once"
        />
        <Stat
          label="Every upgrade waits"
          value={r.protocolsAllWait}
          of={r.protocolsReplaceable}
          note="projects where each upgrade has a waiting time or a timelock in between"
        />
        <Stat
          label="Code can be replaced"
          value={r.replaceable}
          of={r.contracts}
          note="contracts with a function that reaches a code-replacing host call"
        />
        <Stat
          label="Signer proven"
          value={r.proven}
          of={r.replaceable}
          note="of those contracts, by a simulated upgrade"
        />
      </dl>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <BarCard
          title="What it takes to replace the code"
          buckets={r.byAnswer}
          total={r.contracts}
          note="Counted per contract. Large projects weigh more here: the table below counts per project."
        />
        <BarCard
          title="Built for protocol interface"
          buckets={r.interfaceProtocol}
          total={r.interfaceProtocol.reduce((s, b) => s + b.count, 0)}
          note="Contracts with their own Wasm. The network runs protocol 30."
        />
        <UpgradeCheckCard />
        <BarCard
          title="Where the running code comes from"
          buckets={r.bySource}
          total={r.bySource.reduce((s, b) => s + b.count, 0)}
          note="A signed build is GitHub’s signature that a workflow of the named repository built exactly this code. Keyholder checks the signature. It does not say that the code is safe."
        />
      </div>

      <section className="card mt-4 overflow-hidden" aria-labelledby="projects-title">
        <SectionTitle
          id="projects-title"
          title="Per project"
          aside={
            <span className="text-[12.5px] text-ink-2">A project is a web domain in the source list</span>
          }
        />
        <ul className="divide-y divide-line">
          {r.protocols.map((p) => (
            <li
              key={p.domain}
              className="grid grid-cols-1 gap-x-4 gap-y-2 px-5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)]"
            >
              <div>
                <h3 className="text-[14px] font-medium">{p.domain}</h3>
                <p className="text-[12.5px] text-ink-3">
                  {p.contracts} contract{p.contracts === 1 ? '' : 's'}
                </p>
              </div>
              <ul className="flex min-w-0 flex-col gap-2">
                {p.setups.map((s) => (
                  <li key={s.answer} className="text-[13.5px]">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Tag tone={TONE[s.kind]}>{s.contracts.length}×</Tag>
                      <span className="first-letter:uppercase">{s.answer}</span>
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-ink-3">
                      {s.contracts.slice(0, SHOWN).map((c, i) => (
                        <span key={c.contractId}>
                          {i > 0 && ' · '}
                          <Link
                            prefetch={false}
                            className="link"
                            href={`/contract/mainnet/${c.contractId}`}
                            title={c.contractId}
                          >
                            {c.name}
                          </Link>{' '}
                          <span className="font-mono text-[11.5px]">{shortId(c.contractId)}</span>
                        </span>
                      ))}
                      {s.contracts.length > SHOWN && ` · and ${s.contracts.length - SHOWN} more`}
                    </p>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="method"
        className="section-rule mt-12 grid grid-cols-1 scroll-mt-16 gap-6 border-t border-line pt-8 text-[14px] text-ink-2 md:grid-cols-2"
        aria-labelledby="method-title"
      >
        <div>
          <h2 id="method-title" className="text-[16px] font-semibold text-ink">
            Method
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-4">
            <li>
              The list is not ours: it is every contract in{' '}
              <a className="link" href={directory} target="_blank" rel="noreferrer">
                StellarExpert’s public directory
              </a>{' '}
              that has a web domain, {r.list.withDomain} of {r.list.listed}. Names and domains are the
              directory’s.
            </li>
            <li>
              Who can replace the code is{' '}
              <strong className="font-medium text-ink">proven by simulation</strong>: Keyholder calls the
              contract’s own upgrade function through RPC <Code>simulateTransaction</Code>, with the code hash
              that is already live. It counts as proof only if the node reports the code as replaced, or the
              call stores a future time for it.
            </li>
            <li>
              When the function takes a caller, each role holder is tried and compared with an address that
              has no role.
            </li>
            <li>
              The real upgrades come from the network’s own <Code>executable_update</Code> events. The
              transaction shows who signed, or which contracts called each other.
            </li>
            <li>Account signers and thresholds come from Horizon. Soroban asks for the medium threshold.</li>
            <li>
              Run it yourself: <Code>pnpm report:mainnet</Code>. It takes about five minutes and needs no key.
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Limits</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-4">
            <li>
              This describes the contracts on that list, not all of Stellar. The list includes old, test and
              unused deployments.
            </li>
            <li>
              “1 key” means one signature on the ledger. An off-chain setup behind that key, such as MPC or a
              custodian, is not visible.
            </li>
            <li>
              A waiting time is the one the contract applies now. It may have ways to change or skip it, such
              as an emergency mode.
            </li>
            <li>
              Where a contract collects approvals, the proof covers who can start an upgrade, not how many
              must approve it.
            </li>
            <li>
              When another contract has to sign, Keyholder follows it up to three steps. A step counts as
              proven only if a simulated call on that contract changes the inspected contract’s code;
              otherwise it says “likely” or “could not read”.
            </li>
            <li>No safety score. A fact here is not an accusation; each project can explain its choices.</li>
          </ul>
        </div>
      </section>
    </Page>
  );
}

/** How the answers compare with upgrades that really happened. */
function UpgradeCheckCard() {
  const c = UPGRADE_CHECK;
  return (
    <section className="card" aria-labelledby="check-title">
      <SectionTitle id="check-title" title="Checked against real upgrades" />
      <div className="px-5 py-4 text-[14px]">
        <p className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[42px]">
          {c.same}
          <span className="ml-1.5 font-mono text-[13px] font-normal tracking-normal text-ink-2">
            of {c.upgrades}
          </span>
        </p>
        <p className="mt-3 max-w-[60ch]">
          upgrades were authorized by the one address that Keyholder names. These are all upgrades on mainnet
          in the {c.days} days before {utc(c.createdAt)}, in {c.contracts} contracts.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-[13px] text-ink-2">
          <li>
            {c.byAccount} signed by an account, {c.byItself} by a smart wallet that changed its own code, and{' '}
            {c.byContract} made by contracts, where the named one was on the way to the upgrade call.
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
      </div>
    </section>
  );
}

function Stat({ label, value, of, note }: { label: string; value: number; of: number; note: string }) {
  return (
    <div className="bg-surface p-4 sm:p-5">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[42px]">
        {value}
        <span className="ml-1.5 font-mono text-[13px] font-normal tracking-normal text-ink-2">of {of}</span>
      </dd>
      <dd className="mt-3 text-[12.5px] leading-snug text-ink-2">{note}</dd>
    </div>
  );
}

function BarCard({
  title,
  buckets,
  total,
  note,
}: {
  title: string;
  buckets: Bucket[];
  total: number;
  note?: string;
}) {
  const shown = buckets.filter((b) => b.count > 0);
  return (
    <section className="card">
      <SectionTitle title={title} />
      <div className="px-5 py-4">
        <ul className="flex flex-col gap-2.5">
          {shown.map((b) => (
            <li key={b.key}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span>{b.label}</span>
                <span className="shrink-0 font-mono tabular-nums text-ink-2">
                  {b.count} of {total}
                </span>
              </div>
              <div
                className="mt-1 h-2 overflow-hidden rounded-full bg-paper ring-1 ring-inset ring-line"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-mark"
                  style={{ width: `${total ? (b.count / total) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        {note && <p className="mt-3 text-[12.5px] text-ink-2">{note}</p>}
      </div>
    </section>
  );
}
