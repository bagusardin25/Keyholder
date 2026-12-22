import type { CheckStatus, StandardStatus } from '@keyholder/analyzer';
import { AlertTriangle, Check, CircleHelp, Info, type LucideIcon, Minus, X } from 'lucide-react';
import { shortId } from '@/lib/format';
import { CopyButton } from './copy-button';
import { Identicon } from './identicon';
import { Words } from './words';

/** The blue band that opens every page that is not an answer. */
export function PageHead({
  title,
  children,
  wide = false,
  full = false,
}: {
  title: string;
  children?: React.ReactNode;
  /** For long titles: smaller type on a wider measure. */
  wide?: boolean;
  /** For pages with nothing else on them. */
  full?: boolean;
}) {
  return (
    <header
      data-tone="blue"
      className={`band band-head pad pb-[clamp(32px,4.4vw,64px)] ${full ? 'min-h-[88svh]' : ''}`}
    >
      <h1 className={`display ${wide ? 'type-2 max-w-[24ch]' : 'type-1 max-w-[17ch]'}`}>
        <Words text={title} />
      </h1>
      {children}
    </header>
  );
}

export function Lead({ children }: { children: React.ReactNode }) {
  return <p className="in-right mt-6 max-w-[62ch] text-[19px] [--d:220ms] [--far:12vw]">{children}</p>;
}

/** An open row of a page: its title on the left, its content on the right. */
export function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="split gap-y-6 border-t border-line py-[clamp(28px,3.4vw,52px)]">
      <div data-anim="">
        <h2 id={id} className="display type-3 in-left scroll-mt-10 [--far:10vw]">
          {title}
        </h2>
        {aside && (
          <div className="in-left mt-2.5 max-w-[34ch] text-[16px] text-ink-2 [--d:90ms] [--far:10vw]">
            {aside}
          </div>
        )}
      </div>
      <div data-anim="" className="min-w-0">
        <div className="in-right [--far:10vw]">{children}</div>
      </div>
    </section>
  );
}

/** A closed row: title and short answer. The detail opens below. */
export function Fold({
  title,
  answer,
  children,
}: {
  title: string;
  answer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <details data-anim="" className="fold border-t border-line">
      <summary className="split">
        <h2 className="display type-3">
          <span className="in-left inline-block [--far:10vw]">{title}</span>
        </h2>
        <span className="text-ink-2">
          <span className="in-right inline-block [--far:10vw]">{answer}</span>
        </span>
      </summary>
      <div className="pb-10 pt-1">{children}</div>
    </details>
  );
}

export type Tone = 'solid' | 'hot' | 'outline' | 'quiet';
const TONE: Record<Tone, string> = {
  solid: 'bg-ink text-paper',
  hot: 'bg-hot text-night',
  outline: 'ring-[1.5px] ring-inset ring-line-strong',
  quiet: 'bg-raised',
};

/** The one small label for a state or a kind. Yellow marks what deserves a look. */
export function Tag({
  tone,
  Icon,
  className = '',
  children,
}: {
  tone: Tone;
  Icon?: LucideIcon;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-0.5 text-[15px] font-semibold leading-6 ${TONE[tone]} ${className}`}
    >
      {Icon && <Icon aria-hidden="true" className="size-4" strokeWidth={2.5} />}
      {children}
    </span>
  );
}

type AnyStatus = CheckStatus | StandardStatus;

const STATUS: Record<AnyStatus, { label: string; tone: Tone; Icon: LucideIcon }> = {
  met: { label: 'Met', tone: 'outline', Icon: Check },
  pass: { label: 'Pass', tone: 'outline', Icon: Check },
  not_met: { label: 'Not met', tone: 'hot', Icon: X },
  fail: { label: 'Fail', tone: 'hot', Icon: X },
  warn: { label: 'Warning', tone: 'hot', Icon: AlertTriangle },
  unknown: { label: 'Unknown', tone: 'quiet', Icon: CircleHelp },
  info: { label: 'Info', tone: 'quiet', Icon: Info },
  'n/a': { label: 'N/A', tone: 'quiet', Icon: Minus },
};

export function StatusTag({ status }: { status: AnyStatus }) {
  const s = STATUS[status];
  return (
    <Tag tone={s.tone} Icon={s.Icon} className="self-start">
      {s.label}
    </Tag>
  );
}

/** A list of checks as one row of marks: the short answer of a folded checklist. */
export function StatusMarks({ statuses }: { statuses: AnyStatus[] }) {
  const words = [...new Set(statuses)].map(
    (s) => `${statuses.filter((x) => x === s).length} ${STATUS[s].label.toLowerCase()}`,
  );
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span aria-hidden="true" className="flex gap-1">
        {statuses.map((s, i) => {
          const { tone, Icon } = STATUS[s];
          return (
            <span
              key={i}
              className={`grid size-6 place-items-center rounded-full ${tone === 'hot' ? TONE.hot : `text-ink ${TONE[tone]}`}`}
            >
              <Icon className="size-3.5" strokeWidth={3} />
            </span>
          );
        })}
      </span>
      {words.join(', ')}
    </span>
  );
}

/** Address or hash: mono, truncated on small screens, copyable, optionally linked; `avatar` adds the address identicon. */
export function Mono({
  value,
  href,
  avatar = false,
  className = '',
}: {
  value: string;
  href?: string;
  avatar?: boolean;
  className?: string;
}) {
  const text = (
    <>
      <span className="hidden sm:inline">{value}</span>
      <span className="sm:hidden">{shortId(value, 6, 6)}</span>
    </>
  );
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 font-mono text-[16px] ${className}`}>
      {avatar && <Identicon value={value} size={20} className="mr-1" />}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="link min-w-0 break-all" title={value}>
          {text}
        </a>
      ) : (
        <span className="min-w-0 break-all" title={value}>
          {text}
        </span>
      )}
      <CopyButton value={value} />
    </span>
  );
}

/** Inline code. */
export function Code({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-[0.94em] [overflow-wrap:anywhere]">{children}</code>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-shimmer rounded-lg bg-current opacity-15 ${className}`}
    />
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warn' | 'fail';
  title: string;
  children?: React.ReactNode;
}) {
  const cls = {
    info: 'bg-raised',
    warn: 'bg-hot text-night',
    fail: 'ring-2 ring-inset ring-fail',
  }[tone];
  const Icon = tone === 'info' ? Info : AlertTriangle;
  return (
    <div
      role={tone === 'fail' ? 'alert' : 'status'}
      className={`flex gap-3.5 rounded-[20px] px-6 py-5 ${cls}`}
    >
      <Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${tone === 'fail' ? 'text-fail' : ''}`} />
      <div className="min-w-0">
        <p className="font-bold">{title}</p>
        {children && <div className="mt-1 max-w-[80ch]">{children}</div>}
      </div>
    </div>
  );
}
