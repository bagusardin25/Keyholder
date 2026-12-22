import type { Metadata } from 'next';
import { DiffTool } from '@/components/diff-tool';
import { Lead, PageHead } from '@/components/ui';

export const metadata: Metadata = { title: 'Compare before you upgrade' };

export default async function DiffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <>
      <PageHead title="What powers does the new code add?" wide>
        <Lead>
          Upgrading a contract? Give Keyholder the new code. It lists every power the new version gains or
          loses, before you sign.
        </Lead>
      </PageHead>
      <DiffTool autoSample={sp.sample === 'vault'} />
    </>
  );
}
