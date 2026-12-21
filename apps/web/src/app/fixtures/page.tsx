import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { explorerUrl } from '@keyholder/analyzer';
import { FIXTURES, FIXTURES_DEPLOYED_AT, type Fixture } from '@/data/fixtures';
import { CopyButton } from '@/components/copy-button';
import { shortId, utc } from '@/lib/format';

export const metadata: Metadata = { title: 'Demo fixtures' };

const ANSWER: Record<Fixture['expect']['codeCanChange'], string> = { yes: 'Code can change', no: 'Code is fixed', fleet: 'Code follows a fleet owner' };

export default function FixturesPage() {
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-6 pt-10 sm:px-6">
      <p className="eyebrow">Testnet demo fixtures</p>
      <h1 className="mt-1 font-display text-[34px] font-semibold leading-tight tracking-[-0.03em]">Four contracts we control, one per kind of power</h1>
      <p className="mt-2 max-w-[62ch] text-[15px] text-ink-2">
        Mainnet contracts show what exists today. These fixtures show every case on purpose, so each Keyholder finding can be checked against
        code you can read in <span className="font-mono text-[13.5px]">contracts/</span>. They are labelled “Demo fixture” wherever they appear.
      </p>

      <p className="mt-2 text-[13px] text-ink-3">
        Live on testnet since {utc(FIXTURES_DEPLOYED_AT)}. <span className="font-mono text-[12px]">pnpm fixtures:check</span> reads all four and compares
        the answers; <span className="font-mono text-[12px]">pnpm demo:upgrade</span> deploys a fresh vault and upgrades it.
      </p>

      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {FIXTURES.map((f) => (
          <li key={f.name} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[12.5px] text-ink-2">{f.name}</p>
                <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">{f.title}</h2>
              </div>
              <span className="shrink-0 rounded-[6px] bg-met-bg px-1.5 py-0.5 text-[12px] font-medium text-met">On testnet</span>
            </div>
            <p className="mt-2 text-[14px] text-ink-2">{f.proves}</p>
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
                    <a className="link inline-flex items-center gap-1" href={explorerUrl('testnet', 'tx', t.hash)} target="_blank" rel="noreferrer">
                      {t.label} <ExternalLink aria-hidden="true" className="size-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </details>
            <div className="mt-auto pt-4 text-[13.5px]">
              <Link className="link" href={`/contract/testnet/${f.contractId}`}>
                Inspect on testnet →
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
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
