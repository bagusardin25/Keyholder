'use client';

import type { Network } from '@keyholder/analyzer';
import { Switch } from './switch';

const NETWORKS: { value: Network; label: string }[] = [
  { value: 'mainnet', label: 'Mainnet' },
  { value: 'testnet', label: 'Testnet' },
];

/** The contract ID input with its network, the same on every page. `children` is the button, if there is one. */
export function ContractIdField({
  value,
  onValue,
  network,
  onNetwork,
  invalid = false,
  describedBy,
  children,
}: {
  value: string;
  onValue: (v: string) => void;
  network: Network;
  onNetwork: (n: Network) => void;
  invalid?: boolean;
  describedBy?: string | undefined;
  children?: React.ReactNode;
}) {
  return (
    <div className="ask">
      <input
        value={value}
        onChange={(e) => onValue(e.target.value)}
        aria-label="Contract ID"
        placeholder="Paste a contract ID"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="characters"
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
      <Switch label="Network" value={network} options={NETWORKS} onChange={onNetwork} />
      {children}
    </div>
  );
}
