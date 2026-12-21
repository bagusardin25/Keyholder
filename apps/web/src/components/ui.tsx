import { AlertTriangle, Check, CircleHelp, Info, Minus, X } from 'lucide-react';
import type { CheckStatus, StandardStatus } from '@keyholder/analyzer';
import { CopyButton } from './copy-button';
import { Identicon } from './identicon';
import { shortId } from '@/lib/format';

type AnyStatus = CheckStatus | StandardStatus;

const STATUS: Record<AnyStatus, { label: string; cls: string; Icon: typeof Check }> = {
  met: { label: 'Met', cls: 'bg-met-bg text-met', Icon: Check },
  pass: { label: 'Pass', cls: 'bg-met-bg text-met', Icon: Check },
  not_met: { label: 'Not met', cls: 'bg-fail-bg text-fail', Icon: X },
  fail: { label: 'Fail', cls: 'bg-fail-bg text-fail', Icon: X },
  warn: { label: 'Warning', cls: 'bg-warn-bg text-warn', Icon: AlertTriangle },
  unknown: { label: 'Unknown', cls: 'bg-unknown-bg text-unknown', Icon: CircleHelp },
  info: { label: 'Info', cls: 'bg-accent-soft text-accent', Icon: Info },
  'n/a': { label: 'N/A', cls: 'bg-transparent text-ink-2 ring-1 ring-inset ring-line', Icon: Minus },
};

export function StatusTag({ status, className = '' }: { status: AnyStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 self-start items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[12px] font-medium leading-5 ${s.cls} ${className}`}>
      <s.Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {s.label}
    </span>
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

export function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-[5px] bg-paper px-1 py-0.5 font-mono text-[12.5px] text-ink ring-1 ring-inset ring-line">{children}</code>;
}

export function SectionTitle({ id, eyebrow, title, aside }: { id?: string; eyebrow: string; title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-5 pb-3 pt-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id} className="mt-0.5 text-[16px] font-semibold tracking-tight">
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

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'fail'; title: string; children?: React.ReactNode }) {
  const cls = { info: 'border-line bg-raised', warn: 'border-warn/25 bg-warn-bg', fail: 'border-fail/25 bg-fail-bg' }[tone];
  const Icon = tone === 'info' ? Info : AlertTriangle;
  const iconCls = { info: 'text-accent', warn: 'text-warn', fail: 'text-fail' }[tone];
  return (
    <div role={tone === 'fail' ? 'alert' : 'status'} className={`flex gap-3 rounded-[10px] border px-4 py-3 text-[14px] ${cls}`}>
      <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${iconCls}`} />
      <div>
        <p className="font-medium text-ink">{title}</p>
        {children && <div className="mt-0.5 text-ink-2">{children}</div>}
      </div>
    </div>
  );
}
