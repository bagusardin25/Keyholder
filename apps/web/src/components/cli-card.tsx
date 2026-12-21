/**
 * Excerpt of a real `keyholder inspect` run (mainnet ledger 66,118,630, 22 Dec 2026).
 * IDs and long lines are shortened; nothing here is invented output.
 */
const RUN_LEDGER = '66,118,630';

type Tone = 'cmd' | 'out' | 'head' | 'ok' | 'bad' | 'dim' | 'blank';
const LINES: { t: Tone; text: string; head?: string }[] = [
  { t: 'cmd', text: 'pnpm keyholder inspect CALFCZ…774APUM' },
  { t: 'dim', text: 'CALFCZ…774APUM  (mainnet, as of ledger 66118630, protocol 30)' },
  { t: 'blank', text: '' },
  { t: 'head', head: 'POWERS', text: '  1 key can replace this contract’s code at once, via upgrade().' },
  {
    t: 'ok',
    text: '  how we know  proven: the upgrade was simulated on the live contract (nothing signed or sent)',
  },
  { t: 'out', text: '  simulated    upgrade() → 1 key (GCE5…ZWFH)' },
  { t: 'out', text: '               turned away: GABF…YFH2' },
  { t: 'blank', text: '' },
  { t: 'head', head: 'SDF STANDARDS', text: ' (from the ledger; no overall score)' },
  { t: 'bad', text: '  ✗ Non-urgent privileged changes go through a timelock. …' },
];

const TONE: Record<Tone, string> = {
  cmd: 'text-ink',
  out: 'text-ink-2',
  head: 'text-ink-2',
  ok: 'text-met',
  bad: 'text-fail',
  dim: 'text-ink-3',
  blank: '',
};

export function CliCard() {
  return (
    <figure className="card w-full max-w-full min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b border-line bg-paper/60 px-4 py-2 font-mono text-[11.5px] text-ink-3">
        <span>terminal</span>
        <span>excerpt · real run at ledger {RUN_LEDGER} · lines shortened</span>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-[1.7]">
        {LINES.map((l, i) => (
          <span key={i} className={`block whitespace-pre-wrap [overflow-wrap:anywhere] ${TONE[l.t]}`}>
            {l.t === 'cmd' && <span className="select-none text-accent">$ </span>}
            {l.head && <span className="font-medium text-accent">{l.head}</span>}
            {l.text || ' '}
          </span>
        ))}
      </pre>
      <figcaption className="sr-only">
        Keyholder command-line output for the Upshift vault, shortened.
      </figcaption>
    </figure>
  );
}
