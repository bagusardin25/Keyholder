'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Page, PageHeader } from '@/components/ui';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Page>
      <PageHeader eyebrow="Error" title="This page could not be shown">
        Something failed while building it. Your contract is untouched: Keyholder only reads and simulates.
      </PageHeader>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn btn-secondary">
          Back to Inspect
        </Link>
      </div>
    </Page>
  );
}
