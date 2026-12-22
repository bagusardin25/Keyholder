import { explorerUrl } from '@keyholder/analyzer';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CopyButton } from '@/components/copy-button';
import { Code, Lead, PageHead } from '@/components/ui';
import { FIXTURE_SOURCES, FIXTURES, FIXTURES_DEPLOYED_AT, type Fixture } from '@/data/fixtures';
import { shortId, utc } from '@/lib/format';

export const metadata: Metadata = { title: 'Demo fixtures' };

const ANSWER: Record<Fixture['expect']['codeCanChange'], string> = {
  yes: 'Code can change',
  no: 'Code is fixed',
  fleet: 'Code follows a fleet owner',
};

/** The commit that GitHub signed as the source of the demo contracts. */
const BUILT_FROM = Object.values(FIXTURE_SOURCES)[0];

export default function FixturesPage() {
  return (
    <>
      <PageHead title="Four contracts we control, one per kind of power" wide>
        <Lead>
          Each one runs on testnet and shows one case on purpose, so you can check Keyholder’s answer against
          code you can read.
        </Lead>
      </PageHead>
      <div className="pad pb-16">
        <ul className="grid grid-cols-1 gap-x-14 md:grid-cols-2">
          {FIXTURES.map((f, i) => (
            <li
              key={f.name}
              className={`flex flex-col border-line py-[clamp(30px,3.6vw,56px)] ${i > 0 ? 'border-t' : ''} ${i === 1 ? 'md:border-t-0' : ''}`}
            >
              <h2 className="display type-3">{f.title}</h2>
              <p className="mt-3 max-w-[56ch]">{f.proves}</p>
              <p className="mt-6 text-ink-2">Keyholder should say</p>
              <p className="mt-0.5 max-w-[40ch] text-[21px] font-bold leading-snug">
                {ANSWER[f.expect.codeCanChange]}. Changed by: {f.expect.changedBy}.
              </p>
              <dl className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
                <Row term="Contract">
                  <ShortId id={f.contractId} />
                </Row>
                {f.related.map((r) => (
                  <Row key={r.contractId} term={r.label}>
                    <ShortId id={r.contractId} />
                  </Row>
                ))}
                <Row term="Source">
                  <Code>{f.source}</Code>
                </Row>
                {f.wasm && (
                  <Row term="Wasm">
                    <a className="link" href={f.wasm} download>
                      <Code>{f.wasm.split('/').pop()}</Code>
                    </a>
                  </Row>
                )}
                <Row term={f.txs.length === 1 ? 'Transaction' : 'Transactions'}>
                  <ul>
                    {f.txs.map((t) => (
                      <li key={t.hash}>
                        <a
                          className="link"
                          href={explorerUrl('testnet', 'tx', t.hash)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </Row>
              </dl>
              <p className="mt-auto pt-8">
                <Link className="link-strong text-[19px]" href={`/contract/testnet/${f.contractId}`}>
                  Inspect it
                </Link>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-[90ch] border-t border-line pt-7 text-ink-2">
          On testnet since {utc(FIXTURES_DEPLOYED_AT)}.{' '}
          {BUILT_FROM?.commit && (
            <>
              GitHub built and signed their code from{' '}
              <a className="link" href={BUILT_FROM.evidence[0]?.url} target="_blank" rel="noreferrer">
                commit {BUILT_FROM.commit.slice(0, 7)}
              </a>
              .{' '}
            </>
          )}
          <Code>pnpm fixtures:check</Code> reads all four and compares the answers.{' '}
          <Code>pnpm demo:upgrade</Code> deploys a fresh vault and upgrades it.
        </p>
      </div>
    </>
  );
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-ink-2">{term}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function ShortId({ id }: { id: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[16px]">
      <Link className="link" prefetch={false} href={`/contract/testnet/${id}`} title={id}>
        {shortId(id, 6, 6)}
      </Link>
      <CopyButton value={id} />
    </span>
  );
}
