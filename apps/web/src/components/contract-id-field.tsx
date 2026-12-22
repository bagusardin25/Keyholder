'use client';

import type { Network } from '@keyholder/analyzer';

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
      <select
        aria-label="Network"
        value={network}
        onChange={(e) => onNetwork(e.target.value as Network)}
        className="mx-1 h-12 cursor-pointer rounded-full bg-transparent px-3 text-[16px] font-semibold"
      >
        <option value="mainnet">Mainnet</option>
        <option value="testnet">Testnet</option>
      </select>
      {children}
    </div>
  );
}
