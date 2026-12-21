import type { Metadata } from 'next';
import Link from 'next/link';
import { FIXTURES } from '@/data/fixtures';
import { Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Demo fixtures' };

export default function FixturesPage() {
  const deployed = FIXTURES.filter((f) => f.contractId);
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-6 pt-10 sm:px-6">
      <p className="eyebrow">Testnet demo fixtures</p>
      <h1 className="mt-1 font-display text-[34px] font-semibold leading-tight tracking-[-0.03em]">Four contracts we control, one per kind of power</h1>
      <p className="mt-2 max-w-[62ch] text-[15px] text-ink-2">
        Mainnet contracts show what exists today. These fixtures show every case on purpose, so each Keyholder finding can be checked against
        code you can read in <span className="font-mono text-[13.5px]">contracts/</span>. They are labelled “Demo fixture” wherever they appear.
      </p>

      {deployed.length === 0 && (
        <div className="mt-6">
          <Notice tone="info" title="Not deployed to testnet yet">
            The Wasm for two fixtures is built and served below. Deployment (contract IDs and transaction hashes in{' '}
            <span className="font-mono text-[13px]">evidence/fixtures.json</span>) comes in the next build phase.
          </Notice>
        </div>
      )}

      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {FIXTURES.map((f) => (
          <li key={f.name} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[12.5px] text-ink-2">{f.name}</p>
                <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">{f.title}</h2>
              </div>
              <span
                className={`shrink-0 rounded-[6px] px-1.5 py-0.5 text-[12px] font-medium ${
                  f.contractId ? 'bg-met-bg text-met' : f.status === 'built' ? 'bg-accent-soft text-accent' : 'bg-unknown-bg text-unknown'
                }`}
              >
                {f.contractId ? 'On testnet' : f.status === 'built' ? 'Wasm built · not deployed' : 'Planned'}
              </span>
            </div>
            <p className="mt-2 text-[14px] text-ink-2">{f.proves}</p>
            <div className="mt-4 rounded-[8px] border border-line bg-paper/60 px-3 py-2.5">
              <p className="text-[12px] text-ink-2">Keyholder should say</p>
              <p className="mt-0.5 font-display text-[16px] font-medium leading-snug">{f.expected}</p>
            </div>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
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
            <div className="mt-auto pt-4 text-[13.5px]">
              {f.contractId ? (
                <Link className="link" href={`/contract/testnet/${f.contractId}`}>
                  Inspect on testnet →
                </Link>
              ) : f.wasm ? (
                <Link className="link" href="/diff?sample=vault">
                  Compare its Wasm in Diff →
                </Link>
              ) : (
                <span className="text-ink-2">Arrives with the testnet deployment.</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
