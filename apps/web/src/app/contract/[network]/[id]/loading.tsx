import { Skeleton } from '@/components/ui';

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-6 pt-6 sm:px-6" aria-busy="true" aria-live="polite">
      <p className="mb-4 text-[13px] text-ink-2">Reading the instance, the Wasm and the signer accounts from the ledger…</p>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-7 w-80" />
        <Skeleton className="h-4 w-[420px] max-w-full" />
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
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
