import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Control } from '@keyholder/analyzer';
import { ContractForm } from '@/components/contract-form';
import { OrbitKeys } from '@/components/orbit-keys';
import { ReportView } from '@/components/report-view';
import { EXAMPLES, labelFor, recordedReport } from '@/lib/recorded';

const PREVIEW_ID = 'CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M';

const CHANGE_LABEL = { yes: 'can change', no: 'fixed code', fleet: 'fleet', unknown: 'unknown' } as const;

export default function InspectPage() {
  const preview = recordedReport('mainnet', PREVIEW_ID);
  const previewLabel = labelFor('mainnet', PREVIEW_ID);
  const signerSet = preview?.powers
    .map((p) => p.control)
    .find((c): c is Extract<Control, { type: 'multisig' | 'single_key' }> => c.type === 'multisig' || c.type === 'single_key');
  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
      <section className="grid gap-10 pb-10 pt-10 sm:pt-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
        <div className="min-w-0">
          <p className="eyebrow inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
            Soroban contract powers, read from the ledger
          </p>
          <h1 className="mt-3 font-display text-[38px] font-semibold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[54px]">
            Who can change <span className="text-accent">this contract?</span>
          </h1>
          <p className="mt-4 max-w-[52ch] text-[16px] text-ink-2">
            Paste a contract ID. Keyholder reads its bytecode, storage and signer thresholds from the Stellar ledger and tells you whether the
            code can be replaced, by whom, with how many keys, and how it meets the latest protocol changes.
          </p>
          <div className="mt-7">
            <ContractForm />
          </div>
          <div className="mt-1">
            <p className="text-[13px] text-ink-2">Or try a real mainnet contract:</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {EXAMPLES.map((e) => (
                <li key={e.contractId}>
                  <Link
                    href={`/contract/${e.network}/${e.contractId}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[13px] text-ink transition-colors hover:border-line-strong hover:bg-raised"
                  >
                    {e.label}
                    <span className={`font-mono text-[11px] ${e.codeCanChange === 'yes' ? 'text-warn' : 'text-ink-3'}`}>{CHANGE_LABEL[e.codeCanChange]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {signerSet && preview && (
          <figure className="mx-auto hidden w-full max-w-[440px] lg:block">
            <OrbitKeys required={signerSet.required} total={signerSet.total} />
            <figcaption className="mt-2 text-center font-mono text-[12px] leading-relaxed text-ink-3">
              {previewLabel?.label ?? 'Example contract'}: <span className="text-accent">{signerSet.required}</span> of {signerSet.total} keys{' '}
              {preview.summary.codeCanChange === 'yes' ? 'can replace the code' : 'sign for its role holder'}
              <br />
              recorded at mainnet ledger {preview.asOfLedger.toLocaleString('en-US')}
            </figcaption>
          </figure>
        )}
      </section>

      {preview && (
        <section aria-label="Example report" className="pb-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-ink-2">Example report: real analyzer output for {previewLabel?.label ?? 'a mainnet contract'}</p>
            <Link href={`/contract/mainnet/${PREVIEW_ID}`} className="link inline-flex items-center gap-1 text-[13px]">
              Read it live, with code and readiness <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          <ReportView report={preview} source="recorded" compact {...(previewLabel ? { label: previewLabel.label } : {})} />
        </section>
      )}

      <section aria-labelledby="how-title" className="mt-12 border-t border-line pt-8">
        <h2 id="how-title" className="text-[16px] font-semibold tracking-tight">
          How Keyholder reads a contract
        </h2>
        <ol className="mt-4 grid gap-3 text-[14px] text-ink-2 md:grid-cols-3">
          <li className="card p-5">
            <p className="font-mono text-[12px] text-accent">01 · bytecode</p>
            <p className="mt-1">
              <span className="font-medium text-ink">Can the code change?</span> It walks the Wasm call graph from every exported function to
              the host calls that replace code (<span className="font-mono text-[12.5px]">update_current_contract_wasm</span>, CAP-85
              executable references) and to <span className="font-mono text-[12.5px]">require_auth</span>.
            </p>
          </li>
          <li className="card p-5">
            <p className="font-mono text-[12px] text-accent">02 · storage + accounts</p>
            <p className="mt-1">
              <span className="font-medium text-ink">Who holds the key?</span> It finds role addresses in instance storage and in persistent
              keys built from the contract’s own spec, then reads each account’s signers against the medium threshold Soroban uses.
            </p>
          </li>
          <li className="card p-5">
            <p className="font-mono text-[12px] text-accent">03 · standards + readiness</p>
            <p className="mt-1">
              <span className="font-medium text-ink">What does it mean?</span> Each finding maps to a line of SDF’s DeFi security standards and
              to Protocol 28–30 changes (fleet upgrades, muxed W addresses), with a link to check it yourself.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
