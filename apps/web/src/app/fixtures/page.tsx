import { explorerUrl } from '@keyholder/analyzer';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CopyButton } from '@/components/copy-button';
import { KeyRow, type Signs } from '@/components/key-glyph';
import { Code, Lead, PageHead } from '@/components/ui';
import { FIXTURE_SOURCES, FIXTURES, FIXTURES_DEPLOYED_AT, type Fixture } from '@/data/fixtures';
import { shortId, utc } from '@/lib/format';
import type { Tone } from '@/lib/verdict';

export const metadata: Metadata = {
  title: 'Demo contracts',
  description: 'Four contracts on Stellar testnet, one per kind of answer, to check Keyholder against.',
};

/** The same answer as `expect` in data/fixtures.ts, which `pnpm fixtures:check` compares with a live read. */
const ANSWER: Record<string, { tone: Tone; sentence: string; signs: Signs }> = {
  'vault-single-key': {
    tone: 'hot',
    sentence: 'One key can rewrite it, at once.',
    signs: { kind: 'keys', required: 1, total: 1 },
  },
  'vault-timelock': {
    tone: 'mid',
    sentence: 'One key can rewrite it, but it has to wait 5 minutes.',
    signs: { kind: 'contract' },
  },
  'fleet-owner': {
    tone: 'hot',
    sentence: 'One key rewrites three vaults in one call.',
    signs: { kind: 'keys', required: 1, total: 1 },
  },
  'immutable-vault': { tone: 'off', sentence: 'Nobody can rewrite it.', signs: { kind: 'none' } },
};

/** The commit that GitHub signed as the source of the demo contracts. */
const BUILT_FROM = Object.values(FIXTURE_SOURCES)[0];

export default function FixturesPage() {
  return (
    <>
      <PageHead title="Four demo contracts, four different answers" wide>
        <Lead>
          We wrote these contracts and put them on Stellar testnet. Their code is public, so you can check
          that Keyholder gets each answer right.
        </Lead>
      </PageHead>
      <ul className="grid grid-cols-1 md:grid-cols-2">
        {FIXTURES.map((f, i) => (
          <Demo key={f.name} fixture={f} fromLeft={i % 2 === 0} />
        ))}
      </ul>
      <p className="pad max-w-[96ch] py-10 text-ink-2">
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
    </>
  );
}

function Demo({ fixture: f, fromLeft }: { fixture: Fixture; fromLeft: boolean }) {
  const answer = ANSWER[f.name];
  if (!answer) throw new Error(`No answer is written for the demo contract "${f.name}"`);
  return (
    <li
      data-tone={answer.tone}
      className="band flex flex-col gap-9 border-b border-line px-[clamp(18px,2.8vw,44px)] py-[clamp(30px,3.6vw,56px)] md:odd:border-r"
    >
      <KeyRow signs={answer.signs} small />
      <div data-anim="" className="grow">
        <div className={`[--far:12vw] ${fromLeft ? 'in-left' : 'in-right'}`}>
          <p className="font-semibold">{f.title}</p>
          <h2 className="display type-2 mt-2 max-w-[15ch]">{answer.sentence}</h2>
          <p className="mt-5 max-w-[52ch] text-[18px]">{f.proves}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
        <Link className="link-strong text-[19px]" href={`/contract/testnet/${f.contractId}`}>
          See Keyholder’s answer
        </Link>
      </div>
      <details className="fold border-t border-current">
        <summary>
          <span className="font-bold">Check it yourself</span>
        </summary>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 pb-2">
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
          <Row term="Expected answer">Changed by: {f.expect.changedBy}</Row>
        </dl>
      </details>
    </li>
  );
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt>{term}</dt>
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
