import Link from 'next/link';
import { shortId } from '@/lib/format';
import type { Protocol } from '@/lib/report';
import { type Tone, toneOf } from '@/lib/verdict';

/** Every contract of a project as a dot, in the colours of the map. */
function Dots({ project }: { project: Protocol }) {
  const dots = project.setups
    .flatMap((s) => s.contracts.map(() => toneOf(s.kind, s.answer)))
    .sort((a, b) => 'hot mid off'.indexOf(a) - 'hot mid off'.indexOf(b));
  const small = dots.length > 60;
  return (
    <span aria-hidden="true" className={`flex flex-wrap ${small ? 'gap-[3px]' : 'gap-[5px]'}`}>
      {dots.map((tone, i) => (
        <span
          key={i}
          className={`in-pop rounded-full ${small ? 'size-2' : 'size-3.5'} ${DOT[tone]}`}
          style={{ '--i': small ? i / 6 : i, '--d': '200ms' } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

const DOT: Record<Tone, string> = {
  hot: 'bg-hot in-data-[theme=light]:ring-[1.5px] in-data-[theme=light]:ring-inset in-data-[theme=light]:ring-night',
  mid: 'bg-ink-3',
  off: 'border-2 border-line-strong',
};

/** How many contracts of a project one key can replace at once. */
export const oneKeyCount = (p: Protocol) =>
  p.setups.reduce((n, s) => n + (toneOf(s.kind, s.answer) === 'hot' ? s.contracts.length : 0), 0);

/** Home page: the projects where one key is enough, each leading to its place in the report. */
export function ProjectLinks({ projects }: { projects: Protocol[] }) {
  return (
    <ul>
      {projects.map((p) => (
        <li key={p.domain} data-anim="" className="border-t border-line">
          {/* A plain link: the browser then opens the folded row that the hash points into. */}
          <a
            href={`/report#${p.domain}`}
            className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2.5 py-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_5rem]"
          >
            <span className="display type-3 transition-transform duration-300 [overflow-wrap:anywhere] group-hover:translate-x-2.5 group-hover:text-accent">
              <span className="in-left inline-block">{p.domain}</span>
            </span>
            <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
              <Dots project={p} />
            </span>
            <span className="col-start-2 row-start-1 whitespace-nowrap text-right tabular-nums md:col-start-auto md:row-start-auto">
              <span className="in-right inline-block [--far:10vw]">
                {oneKeyCount(p)} of {p.contracts}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Links shown per answer; the rest is in the data file. */
const SHOWN = 6;

/** Report page: every project, with its answers and contracts behind the row. */
export function ProjectFolds({ projects }: { projects: Protocol[] }) {
  return (
    <ul className="border-b border-line">
      {projects.map((p) => (
        <li key={p.domain} data-anim="" className="border-t border-line">
          <details className="fold">
            <summary className="split">
              <h3 className="display type-3 [overflow-wrap:anywhere]">
                <span className="in-left inline-block [--far:10vw]">{p.domain}</span>
              </h3>
              <span>
                <Dots project={p} />
                <span className="sr-only">
                  {p.contracts} contract{p.contracts === 1 ? '' : 's'}, {oneKeyCount(p)} with one key
                </span>
              </span>
            </summary>
            <ul
              id={p.domain}
              className="grid scroll-mt-28 gap-x-12 gap-y-6 pb-8 sm:grid-cols-2 xl:grid-cols-3"
            >
              {p.setups.map((s) => (
                <li key={s.answer}>
                  <p className="font-bold">
                    <span className="inline-block first-letter:uppercase">{s.answer}</span>
                    <span className="font-normal text-ink-2">
                      , {s.contracts.length} contract{s.contracts.length === 1 ? '' : 's'}
                    </span>
                  </p>
                  <ul className="mt-1.5 text-[16px]">
                    {s.contracts.slice(0, SHOWN).map((c) => (
                      <li key={c.contractId} className="flex flex-wrap items-baseline gap-x-2.5">
                        <Link
                          prefetch={false}
                          className="link"
                          href={`/contract/mainnet/${c.contractId}`}
                          title={c.contractId}
                        >
                          {c.name}
                        </Link>
                        <span className="font-mono text-[14px] text-ink-2">{shortId(c.contractId)}</span>
                      </li>
                    ))}
                    {s.contracts.length > SHOWN && (
                      <li className="text-ink-2">and {s.contracts.length - SHOWN} more</li>
                    )}
                  </ul>
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}
