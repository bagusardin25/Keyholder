import { Page, Skeleton } from '@/components/ui';

export default function Loading() {
  return (
    <Page>
      <p className="eyebrow" role="status">
        Reading the ledger and simulating an upgrade…
      </p>
      <div className="mt-3 flex items-center gap-4" aria-hidden="true">
        <Skeleton className="size-14 shrink-0 rounded-[12px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-4 w-[420px] max-w-full" />
        </div>
      </div>
      <div className="card mt-5 p-5">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="mt-2 h-4 w-48" />
        <Skeleton className="mt-6 h-8 w-[85%]" />
        <Skeleton className="mt-2 h-8 w-[60%]" />
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 sm:w-48" />
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </Page>
  );
}
