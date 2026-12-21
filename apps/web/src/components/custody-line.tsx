import { ArrowDown, ArrowRight, Ban } from 'lucide-react';
import { Identicon } from './identicon';

export interface CustodyNode {
  kicker: string;
  title: string;
  sub?: string;
  mono?: boolean;
  /** When the node is an address, its identicon is drawn before the title. */
  address?: string;
  tone?: 'default' | 'end' | 'stop' | 'alert' | 'muted';
}

/**
 * The product's motif: one power path drawn left to right,
 * function → host call → holder → who signs for the holder.
 * Stacks vertically on narrow screens.
 */
export function CustodyLine({
  label,
  nodes,
  index = 0,
}: {
  label: string;
  nodes: CustodyNode[];
  index?: number;
}) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-[13px] text-ink-2">{label}</figcaption>
      <ol className="flex flex-col items-stretch gap-0 sm:flex-row sm:flex-wrap sm:items-center sm:gap-y-2">
        {nodes.map((n, i) => (
          <li key={i} className="flex flex-col items-start sm:flex-row sm:items-center">
            <Node node={n} />
            {i < nodes.length - 1 && <Connector delay={(index * nodes.length + i) * 90} step={i} />}
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Node({ node }: { node: CustodyNode }) {
  const tone = node.tone ?? 'default';
  const cls = {
    default: 'border-line bg-raised',
    end: 'border-accent/50 bg-accent-soft glow-accent',
    stop: 'border-line bg-paper',
    alert: 'border-fail/35 bg-fail-bg',
    muted: 'border-line bg-unknown-bg',
  }[tone];
  return (
    <div className={`min-w-0 max-w-full rounded-[8px] border px-3 py-2 sm:max-w-[320px] ${cls}`}>
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-2">{node.kicker}</p>
      <p
        className={`mt-0.5 flex items-center gap-1.5 [overflow-wrap:anywhere] text-[14px] font-medium text-ink ${node.mono ? 'font-mono text-[13px]' : ''}`}
      >
        {tone === 'stop' && <Ban aria-hidden="true" className="size-3.5 shrink-0 text-ink-2" />}
        {node.address && <Identicon value={node.address} size={15} />}
        {node.title}
      </p>
      {node.sub && <p className="mt-0.5 text-[12.5px] leading-snug text-ink-2">{node.sub}</p>}
    </div>
  );
}

function Connector({ delay, step }: { delay: number; step: number }) {
  return (
    <span aria-hidden="true" className="flex items-center justify-center text-accent/80">
      <span className="hidden items-center sm:flex">
        <span
          className="relative block h-px w-6 origin-left overflow-hidden animate-[grow-x_420ms_ease-out_both] bg-linear-to-r from-accent/25 to-accent/80"
          style={{ animationDelay: `${delay}ms` }}
        >
          <span
            className="custody-glint absolute inset-y-0 left-0 w-3 bg-linear-to-r from-transparent via-accent-hover to-transparent"
            style={{ animationDelay: `${step * 520}ms` }}
          />
        </span>
        <ArrowRight className="-ml-1 size-3.5" />
      </span>
      <span className="flex flex-col items-center py-0.5 pl-4 sm:hidden">
        <span
          className="block h-3 w-px origin-top animate-[grow-y_420ms_ease-out_both] bg-linear-to-b from-accent/25 to-accent/80"
          style={{ animationDelay: `${delay}ms` }}
        />
        <ArrowDown className="-mt-1 size-3.5" />
      </span>
    </span>
  );
}
