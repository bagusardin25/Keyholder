import { CopyButton } from '../copy-button';
import { StatusTag } from '../ui';

/** One entry inside an open row: a label on the left, its content on the right. */
export function Entry({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="split gap-y-2.5 border-t border-line py-5 first:border-t-0 first:pt-0">
      <div>{label}</div>
      <div className="min-w-0 max-w-[84ch]">{children}</div>
    </li>
  );
}

export function Checklist({
  items,
}: {
  items: {
    id: string;
    status: React.ComponentProps<typeof StatusTag>['status'];
    title: string;
    detail: string;
    more: React.ReactNode;
  }[];
}) {
  return (
    <ul>
      {items.map((x) => (
        <Entry key={x.id} label={<StatusTag status={x.status} />}>
          <p className="font-bold">{x.title}</p>
          <p className="mt-1">{x.detail}</p>
          <div className="mt-1 text-[16px] text-ink-2">{x.more}</div>
        </Entry>
      ))}
    </ul>
  );
}

/** Hands over the unsigned transaction, so a reader can repeat the simulation. */
export function RunAgain({ xdr }: { xdr: string }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-ink-2">
      Run it again: copy the unsigned transaction
      <CopyButton value={xdr} label="Copy transaction XDR" />
      and paste it into{' '}
      <a
        className="link"
        href="https://lab.stellar.org/endpoints/rpc/simulate-transaction"
        target="_blank"
        rel="noreferrer"
      >
        simulateTransaction in Stellar Lab
      </a>
    </p>
  );
}
