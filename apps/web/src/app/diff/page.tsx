import type { Metadata } from 'next';
import { DiffTool } from '@/components/diff-tool';
import { Code, Page, PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: 'Power diff' };

export default async function DiffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <Page>
      <PageHeader eyebrow="Before you upgrade" title="What powers does the new Wasm add?">
        Compare a candidate Wasm with the code that is live on-chain, or with another Wasm file. Keyholder
        lists privileged functions, upgrade paths and host capabilities that appear or disappear. In CI,{' '}
        <Code wrap>pnpm keyholder diff &lt;contractId&gt; new.wasm</Code> does the same and exits with code 1
        on a policy violation.
      </PageHeader>
      <DiffTool autoSample={sp.sample === 'vault'} />
    </Page>
  );
}
