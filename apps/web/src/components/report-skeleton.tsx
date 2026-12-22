import type { Verdict } from '@/lib/verdict';
import { Skeleton } from './ui';
import { VerdictBand } from './verdict-band';

/** Shown under an answer that is still being read from the live ledger. */
export function Checking({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mb-5 flex items-center gap-2.5 font-semibold">
      <span aria-hidden="true" className="size-3 shrink-0 animate-shimmer rounded-full bg-current" />
      {children}
    </p>
  );
}

/**
 * The contract page before the live read is done. If the mainnet report knows the contract,
 * its recorded answer is there from the start.
 */
export function ReportSkeleton({
  above,
  recorded,
}: {
  above?: React.ReactNode;
  recorded?: { verdict: Verdict; asOf: string } | undefined;
}) {
  return (
    <>
      {recorded ? (
        <VerdictBand
          as="h1"
          head
          verdict={recorded.verdict}
          asOf={recorded.asOf}
          className="min-h-svh"
          above={
            <>
              {above}
              <Checking>Recorded answer. Checking it on the live ledger…</Checking>
            </>
          }
        />
      ) : (
        <section
          data-tone="blue"
          className="band band-head pad flex min-h-svh flex-col justify-between gap-11 pb-10"
        >
          <div>
            {above}
            <Checking>Reading the ledger and simulating an upgrade…</Checking>
            <Skeleton className="h-[clamp(34px,5.6vw,104px)] w-[72%]" />
            <Skeleton className="mt-4 h-[clamp(34px,5.6vw,104px)] w-[42%]" />
          </div>
          <Skeleton className="aspect-square w-[clamp(110px,25vw,340px)] rounded-full" />
          <Skeleton className="h-14 w-full" />
        </section>
      )}
      <div className="pad" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex justify-between border-t border-line py-7">
            <Skeleton className="h-7 w-2/5" />
            <Skeleton className="h-7 w-1/5" />
          </div>
        ))}
      </div>
    </>
  );
}
