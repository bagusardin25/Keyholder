import { explorerUrl } from '@keyholder/analyzer';
import { ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CopyButton } from '@/components/copy-button';
import { ArrowLink, Code, Page, PageHeader, SectionTitle, Tag } from '@/components/ui';
import { FIXTURES, FIXTURES_DEPLOYED_AT, type Fixture } from '@/data/fixtures';
import { shortId, utc } from '@/lib/format';

export const metadata: Metadata = { title: 'Demo fixtures' };

const ANSWER: Record<Fixture['expect']['codeCanChange'], string> = {
  yes: 'Code can change',
  no: 'Code is fixed',
  fleet: 'Code follows a fleet owner',
};

export default function FixturesPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Testnet demo fixtures"
        title="Four contracts we control, one per kind of power"
        meta={
          <>
            Live on testnet since {utc(FIXTURES_DEPLOYED_AT)}. <Code>pnpm fixtures:check</Code> reads all four
            and compares the answers. <Code>pnpm demo:upgrade</Code> deploys a fresh vault and upgrades it.
          </>
        }
      >
        Mainnet contracts show what exists today. These fixtures show every case on purpose, so each Keyholder
        finding can be checked against code you can read in <Code>contracts/</Code>. They are labelled “Demo
        fixture” wherever they appear.
      </PageHeader>

      <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {FIXTURES.map((f) => (
          <li key={f.name} className="card flex flex-col">
            <SectionTitle
              eyebrow={f.name}
              title={f.title}
              aside={
                <Tag tone="met" dot>
                  On testnet
                </Tag>
              }
            />
            <div className="flex flex-1 flex-col px-5 py-4">
              <p className="text-[14px] text-ink-2">{f.proves}</p>
              <div className="mt-4 rounded-[8px] border border-line bg-paper/60 px-3 py-2.5">
                <p className="text-[12px] text-ink-2">Keyholder should say</p>
                <p className="mt-0.5 font-display text-[16px] font-medium leading-snug">
                  {ANSWER[f.expect.codeCanChange]}. Changed by: {f.expect.changedBy}.
                </p>
              </div>
              <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
                <dt className="text-ink-2">Contract</dt>
                <dd>
                  <ShortId id={f.contractId} />
                </dd>
                {f.related.map((r) => (
                  <div key={r.contractId} className="contents">
                    <dt className="text-ink-2">{r.label}</dt>
                    <dd>
                      <ShortId id={r.contractId} />
                    </dd>
                  </div>
                ))}
                <dt className="text-ink-2">Source</dt>
                <dd className="font-mono text-[12.5px]">{f.source}</dd>
                {f.wasm && (
                  <>
                    <dt className="text-ink-2">Wasm</dt>
                    <dd>
                      <a className="link font-mono text-[12.5px]" href={f.wasm} download>
                        {f.wasm.split('/').pop()}
                      </a>
                    </dd>
                  </>
                )}
              </dl>
              <details className="mt-3 rounded-[8px] border border-line bg-paper/60 text-[13px]">
                <summary className="cursor-pointer px-3 py-2 text-ink-2 hover:text-ink">
                  {f.txs.length} transaction{f.txs.length === 1 ? '' : 's'}
                </summary>
                <ul className="flex flex-col gap-1.5 border-t border-line px-3 py-2">
                  {f.txs.map((t) => (
                    <li key={t.hash}>
                      <a
                        className="link inline-flex items-center gap-1"
                        href={explorerUrl('testnet', 'tx', t.hash)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t.label} <ExternalLink aria-hidden="true" className="size-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
              <div className="mt-auto pt-4 text-[13.5px]">
                <ArrowLink href={`/contract/testnet/${f.contractId}`}>Inspect on testnet</ArrowLink>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}

function ShortId({ id }: { id: string }) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[12.5px]">
      <Link className="link" href={`/contract/testnet/${id}`} title={id}>
        {shortId(id, 6, 6)}
      </Link>
      <CopyButton value={id} />
    </span>
  );
}
