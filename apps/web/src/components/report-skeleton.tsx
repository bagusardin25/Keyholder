import type { ReadStep } from '@keyholder/analyzer';
import { Suspense } from 'react';
import type { Steps } from '@/lib/inspect';
import type { Verdict } from '@/lib/verdict';
import { KeyMark } from './key-glyph';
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
  steps,
  recorded,
}: {
  above?: React.ReactNode;
  /** How far the live read is. Without it, nothing is done yet. */
  steps?: Steps;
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
          {above}
          <ReadingSteps steps={steps} />
          <p className="text-[18px]">
            Every part is read from the public ledger, which can take ten seconds. Nothing is signed or sent.
          </p>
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

const STEP_LABEL: [ReadStep, string][] = [
  ['contract', 'Find the contract'],
  ['code', 'Read its code'],
  ['upgrade', 'Simulate an upgrade'],
  ['signers', 'Look up who signs'],
];

/** The live read, part by part. Each keyhole fills when its part is really done. */
function ReadingSteps({ steps }: { steps: Steps | undefined }) {
  return (
    <ol className="steps" aria-live="polite">
      {STEP_LABEL.map(([name, label]) => (
        <li key={name}>
          {steps ? (
            <Suspense fallback={<StepLine label={label} />}>
              <DoneStep done={steps[name]} label={label} />
            </Suspense>
          ) : (
            <StepLine label={label} />
          )}
        </li>
      ))}
    </ol>
  );
}

async function DoneStep({ done, label }: { done: Promise<void>; label: string }) {
  await done;
  return <StepLine label={label} done />;
}

function StepLine({ label, done = false }: { label: string; done?: boolean }) {
  return (
    <span className="step display type-2" data-done={done ? '' : undefined}>
      <span className="step-mark">{done && <KeyMark className="in-turn size-full" />}</span>
      {label}
      {done && <span className="sr-only">, done</span>}
    </span>
  );
}
