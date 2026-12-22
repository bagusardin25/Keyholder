import type { Verdict } from '@/lib/verdict';
import { KeyRow } from './key-glyph';
import { Words } from './words';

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
  still = false,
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
  /** Without the entrance: for a live answer that replaces the recorded one on the same page. */
  still?: boolean;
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
        <Title key={sentence} data-anim="" className={`display ${size} [overflow-wrap:anywhere]`}>
          <Words text={sentence} still={still} />
        </Title>
      </div>
      <KeyRow key={`keys ${sentence}`} signs={verdict.signs} still={still} />
      <div key={`facts ${sentence}`} data-anim="">
        <div aria-hidden="true" className={`h-0.5 bg-current ${still ? '' : 'in-wipe'}`} />
        <div
          className={`flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pt-5 [--d:350ms] [--far:12vw] ${still ? '' : 'in-right'}`}
        >
          <dl className="grid grid-cols-2 gap-x-[clamp(24px,4.4vw,72px)] gap-y-4 sm:flex sm:flex-wrap">
            {verdict.fn && <Fact term="Function" value={`${verdict.fn}()`} mono />}
            {verdict.signer && <Fact term="Has to sign" value={verdict.signer} mono />}
            {verdict.wait && <Fact term="Waiting time" value={verdict.wait} />}
            <Fact term="Read at" value={asOf} />
          </dl>
          {action}
        </div>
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
