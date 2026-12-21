import type { CheckStatus, StandardStatus } from '@keyholder/analyzer';
import { AlertTriangle, ArrowRight, Check, CircleHelp, Info, type LucideIcon, Minus, X } from 'lucide-react';
import Link from 'next/link';
import { shortId } from '@/lib/format';
import { CopyButton } from './copy-button';
import { Identicon } from './identicon';

/** Frame of every page except the home page's full-bleed background. */
export function Page({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`page ${className}`}>{children}</div>;
}

/** The one page heading: eyebrow, title, lead, and an optional small line with facts such as dates. */
export function PageHeader({
  eyebrow,
  title,
  children,
  meta,
}: {
  eyebrow: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <header>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="page-title mt-2">{title}</h1>
      {children && <div className="lead mt-3">{children}</div>}
      {meta && <p className="mt-2 text-[13px] text-ink-3">{meta}</p>}
    </header>
  );
}

export type Tone = 'met' | 'fail' | 'warn' | 'unknown' | 'accent' | 'outline';
const TONE: Record<Tone, string> = {
  met: 'bg-met-bg text-met',
  fail: 'bg-fail-bg text-fail',
  warn: 'bg-warn-bg text-warn',
  unknown: 'bg-unknown-bg text-unknown',
  accent: 'bg-accent-soft text-accent',
  outline: 'text-ink-2 ring-1 ring-inset ring-line',
};

/** The one small label for a state or a kind: status, source, proof, privilege. */
export function Tag({
  tone,
  Icon,
  dot = false,
  className = '',
  children,
}: {
  tone: Tone;
  Icon?: LucideIcon;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[6px] px-1.5 py-0.5 text-[12px] font-medium leading-5 ${TONE[tone]} ${className}`}
    >
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {Icon && <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />}
      {children}
    </span>
  );
}

/** A link that leads to another view of the app. */
export function ArrowLink({
  href,
  className = '',
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={`link inline-flex items-center gap-1 ${className}`}>
      {children} <ArrowRight aria-hidden="true" className="size-3.5" />
    </Link>
  );
}

type AnyStatus = CheckStatus | StandardStatus;

const STATUS: Record<AnyStatus, { label: string; tone: Tone; Icon: LucideIcon }> = {
  met: { label: 'Met', tone: 'met', Icon: Check },
  pass: { label: 'Pass', tone: 'met', Icon: Check },
  not_met: { label: 'Not met', tone: 'fail', Icon: X },
  fail: { label: 'Fail', tone: 'fail', Icon: X },
  warn: { label: 'Warning', tone: 'warn', Icon: AlertTriangle },
  unknown: { label: 'Unknown', tone: 'unknown', Icon: CircleHelp },
  info: { label: 'Info', tone: 'accent', Icon: Info },
  'n/a': { label: 'N/A', tone: 'outline', Icon: Minus },
};

export function StatusTag({ status, className = '' }: { status: AnyStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <Tag tone={s.tone} Icon={s.Icon} className={`self-start ${className}`}>
      {s.label}
    </Tag>
  );
}

/** Address or hash: mono, truncated on small screens, copyable, optionally linked; `avatar` adds the address identicon. */
export function Mono({
  value,
  href,
  full = false,
  avatar = false,
  className = '',
}: {
  value: string;
  href?: string;
  full?: boolean;
  avatar?: boolean;
  className?: string;
}) {
  const text = (
    <>
      <span className={full ? 'break-all' : 'hidden sm:inline'}>{value}</span>
      {!full && <span className="sm:hidden">{shortId(value, 6, 6)}</span>}
    </>
  );
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 font-mono text-[13px] ${className}`}>
      {avatar && <Identicon value={value} size={18} className="mr-1" />}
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

/** Inline code. Short pieces stay on one line; a long command may wrap on a narrow screen. */
export function Code({ children, wrap = false }: { children: React.ReactNode; wrap?: boolean }) {
  return (
    <code
      className={`${wrap ? 'box-decoration-clone [overflow-wrap:anywhere]' : 'whitespace-nowrap'} rounded-[5px] bg-paper px-1 py-0.5 font-mono text-[12.5px] text-ink ring-1 ring-inset ring-line`}
    >
      {children}
    </code>
  );
}

/** Header of every card. */
export function SectionTitle({
  id,
  eyebrow,
  title,
  aside,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  aside?: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap justify-between gap-2 border-b border-line px-5 pb-3 pt-4 ${eyebrow ? 'items-end' : 'items-center'}`}
    >
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 id={id} className={`text-[16px] font-semibold tracking-tight ${eyebrow ? 'mt-0.5' : ''}`}>
          {title}
        </h2>
      </div>
      {aside}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-shimmer rounded-md bg-line/70 ${className}`} />;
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
    info: 'border-line bg-raised',
    warn: 'border-warn/25 bg-warn-bg',
    fail: 'border-fail/25 bg-fail-bg',
  }[tone];
  const Icon = tone === 'info' ? Info : AlertTriangle;
  const iconCls = { info: 'text-accent', warn: 'text-warn', fail: 'text-fail' }[tone];
  return (
    <div
      role={tone === 'fail' ? 'alert' : 'status'}
      className={`flex gap-3 rounded-[10px] border px-4 py-3 text-[14px] ${cls}`}
    >
      <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${iconCls}`} />
      <div>
        <p className="font-medium text-ink">{title}</p>
        {children && <div className="mt-0.5 text-ink-2">{children}</div>}
      </div>
    </div>
  );
}
