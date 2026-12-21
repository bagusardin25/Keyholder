'use client';

import type { Network } from '@keyholder/analyzer';
import { Segmented } from './segmented';

const NETWORKS: { value: Network; label: string }[] = [
  { value: 'mainnet', label: 'Mainnet' },
  { value: 'testnet', label: 'Testnet' },
];

/** The contract ID input with its network switch, the same on the Inspect and Diff forms. */
export function ContractIdField({
  id,
  value,
  onValue,
  network,
  onNetwork,
  invalid = false,
  describedBy,
}: {
  id: string;
  value: string;
  onValue: (v: string) => void;
  network: Network;
  onNetwork: (n: Network) => void;
  invalid?: boolean;
  describedBy?: string | undefined;
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 items-center overflow-hidden rounded-[8px] border bg-surface transition-colors focus-within:border-accent/70 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${invalid ? 'border-fail' : 'border-line-strong'}`}
    >
      <input
        id={id}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder="C… (56 characters)"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="characters"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-[13.5px] text-ink outline-none placeholder:text-ink-3"
      />
      <Segmented label="Network" value={network} options={NETWORKS} onChange={onNetwork} className="mr-1.5" />
    </div>
  );
}
