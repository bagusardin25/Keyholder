import type { Metadata } from 'next';
import { DiffTool } from '@/components/diff-tool';

export const metadata: Metadata = { title: 'Power diff' };

export default async function DiffPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-6 pt-10 sm:px-6">
      <p className="eyebrow">Before you upgrade</p>
      <h1 className="mt-1 font-display text-[34px] font-semibold leading-tight tracking-[-0.03em]">What powers does the new Wasm add?</h1>
      <p className="mt-2 max-w-[64ch] text-[15px] text-ink-2">
        Compare a candidate Wasm with the code that is live on-chain (or with another Wasm file). Keyholder lists privileged functions, upgrade
        paths and host capabilities that appear or disappear. The CLI does the same in CI:{' '}
        <span className="font-mono text-[13.5px]">pnpm keyholder diff &lt;contractId&gt; new.wasm</span> exits with code 1 on a policy violation.
      </p>
      <DiffTool autoSample={sp.sample === 'vault'} />
    </div>
  );
}
