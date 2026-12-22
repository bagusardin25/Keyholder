import { ArrowRight } from 'lucide-react';
import { Identicon } from './identicon';

export interface CustodyNode {
  kicker: string;
  title: string;
  sub?: string;
  mono?: boolean;
  /** When the node is an address, its identicon is drawn before the title. */
  address?: string;
  /** end: who signs in the end. stop: the path goes no further. alert: nobody has to sign. */
  tone?: 'default' | 'end' | 'stop' | 'alert';
}

/**
 * The product's motif: one power path, from the function to who signs for it.
 * It runs left to right and becomes a list on narrow screens.
 */
export function CustodyLine({ label, nodes }: { label: string; nodes: CustodyNode[] }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 text-ink-2">{label}</figcaption>
      <ol className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-stretch">
        {nodes.map((n, i) => (
          <li
            key={i}
            className="in-left flex min-w-0 flex-col gap-3 [--far:60px] md:flex-row md:items-center"
            style={{ '--i': i * 2.5 } as React.CSSProperties}
          >
            {i > 0 && (
              <ArrowRight aria-hidden="true" className="ml-5 size-5 shrink-0 max-md:rotate-90 md:ml-0" />
            )}
            <Node node={n} />
          </li>
        ))}
      </ol>
    </figure>
  );
}

const TONE: Record<NonNullable<CustodyNode['tone']>, string> = {
  default: 'bg-surface',
  stop: 'ring-2 ring-inset ring-line-strong',
  end: 'bg-ink text-paper',
  alert: 'bg-hot text-night',
};

function Node({ node }: { node: CustodyNode }) {
  return (
    <div
      className={`h-full min-w-0 max-w-full rounded-[18px] px-5 py-3.5 md:max-w-[360px] ${TONE[node.tone ?? 'default']}`}
    >
      <p className="text-[15px] first-letter:uppercase">{node.kicker}</p>
      <p
        className={`mt-0.5 flex items-center gap-2 [overflow-wrap:anywhere] ${node.mono ? 'font-mono text-[17px]' : 'text-[18px] font-bold'}`}
      >
        {node.address && <Identicon value={node.address} size={18} />}
        {node.title}
      </p>
      {node.sub && <p className="mt-0.5 text-[15px]">{node.sub}</p>}
    </div>
  );
}
