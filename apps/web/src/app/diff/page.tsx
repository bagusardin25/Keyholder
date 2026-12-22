import type { Metadata } from 'next';
import { DiffTool } from '@/components/diff-tool';
import { Lead, PageHead } from '@/components/ui';

export const metadata: Metadata = { title: 'Power diff' };

export default async function DiffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <>
      <PageHead title="What powers does the new code add?" wide>
        <Lead>Compare a new Wasm with the code that is live, before you sign the upgrade.</Lead>
      </PageHead>
      <DiffTool autoSample={sp.sample === 'vault'} />
    </>
  );
}
