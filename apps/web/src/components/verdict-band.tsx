import type { Verdict } from '@/lib/verdict';
import { KeyRow } from './key-glyph';

/**
 * The answer, one screen wide: a sentence, the keys it takes, and the facts behind it.
 * The colour of the band is the answer too (see `.band` in globals.css).
 */
export function VerdictBand({
  verdict,
  as: Title = 'h2',
  head = false,
  above,
  asOf,
  action,
  className = '',
}: {
  verdict: Verdict;
  as?: 'h1' | 'h2';
  /** True for the first band of a page, which lies under the header. */
  head?: boolean;
  above?: React.ReactNode;
  /** When this was read, for example "Ledger 66,121,099, recorded". */
  asOf: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const { sentence } = verdict;
  // Long names get a smaller size, so the sentence stays within about three lines.
  const size = sentence.length > 62 ? 'type-2 max-w-[26ch]' : 'type-1 max-w-[17ch]';
  return (
    <section
      data-tone={verdict.tone}
      className={`band pad flex flex-col justify-between gap-11 pb-[clamp(26px,3.2vw,44px)] ${head ? 'band-head' : 'pt-[clamp(40px,6vw,84px)]'} ${className}`}
    >
      <div>
        {above}
        <Title className={`display ${size} [overflow-wrap:anywhere]`}>{sentence}</Title>
      </div>
      <KeyRow signs={verdict.signs} />
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 border-t-2 border-current pt-5">
        <dl className="grid grid-cols-2 gap-x-[clamp(24px,4.4vw,72px)] gap-y-4 sm:flex sm:flex-wrap">
          {verdict.fn && <Fact term="Function" value={`${verdict.fn}()`} mono />}
          {verdict.signer && <Fact term="Has to sign" value={verdict.signer} mono />}
          {verdict.wait && <Fact term="Waiting time" value={verdict.wait} />}
          <Fact term="Read at" value={asOf} />
        </dl>
        {action}
      </div>
    </section>
  );
}

function Fact({ term, value, mono = false }: { term: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[15px]">{term}</dt>
      <dd
        className={`mt-0.5 [overflow-wrap:anywhere] ${mono ? 'font-mono text-[17px]' : 'text-[18px] font-semibold'}`}
      >
        {value}
      </dd>
    </div>
  );
}
