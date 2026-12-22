'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Lead, PageHead } from '@/components/ui';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <PageHead title="This page could not be shown." full>
      <Lead>
        Something failed while building it. Your contract is untouched: Keyholder only reads and simulates.
      </Lead>
      <div className="mt-10 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className="btn">
          Try again
        </button>
        <Link href="/" className="btn btn-plain">
          Back to the start
        </Link>
      </div>
    </PageHead>
  );
}
