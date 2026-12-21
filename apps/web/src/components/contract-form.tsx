'use client';

import { ArrowRight, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { CONTRACT_ID_RE } from '@/lib/format';

export function ContractForm({ defaultId = '', defaultNetwork = 'mainnet' }: { defaultId?: string; defaultNetwork?: 'mainnet' | 'testnet' }) {
  const router = useRouter();
  const [id, setId] = useState(defaultId);
  const [network, setNetwork] = useState(defaultNetwork);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = useId();
  const errorId = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = id.trim().toUpperCase();
    if (!value) return setError('Paste a contract ID (it starts with C).');
    if (value.startsWith('G')) return setError('That is an account address (G…). Keyholder inspects contracts, whose IDs start with C.');
    if (!CONTRACT_ID_RE.test(value)) return setError('A contract ID is 56 characters, starts with C, and uses A–Z and 2–7.');
    setError(null);
    startTransition(() => router.push(`/contract/${network}/${value}`));
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-ink">
        Contract ID
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div
          className={`flex min-w-0 flex-1 items-center overflow-hidden rounded-[8px] border bg-surface transition-colors focus-within:border-accent/70 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${error ? 'border-fail' : 'border-line-strong'}`}
        >
          <input
            id={inputId}
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              if (error) setError(null);
            }}
            placeholder="C… (56 characters)"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="characters"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-[13.5px] text-ink outline-none placeholder:text-ink-3"
          />
          <div
            role="group"
            aria-label="Network"
            className="mr-1.5 flex shrink-0 items-center gap-0.5 rounded-[6px] bg-paper p-0.5 font-mono text-[11.5px] ring-1 ring-inset ring-line"
          >
            {(['mainnet', 'testnet'] as const).map((net) => {
              const active = network === net;
              return (
                <button
                  key={net}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setNetwork(net)}
                  className={`cursor-pointer rounded-[4px] px-2 py-1 capitalize transition-colors ${
                    active ? 'bg-raised font-medium text-ink ring-1 ring-inset ring-line-strong/60' : 'text-ink-3 hover:text-ink-2'
                  }`}
                >
                  {net}
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="btn-primary inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] px-4 py-2.5 text-[14px] font-semibold transition-colors disabled:cursor-progress disabled:opacity-80"
        >
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          {pending ? 'Reading the ledger…' : 'Inspect'}
          {!pending && <ArrowRight aria-hidden="true" className="size-4" />}
        </button>
      </div>
      <p id={errorId} role={error ? 'alert' : undefined} className={`mt-1.5 min-h-5 text-[13px] ${error ? 'text-fail' : 'text-ink-2'}`}>
        {error ?? 'Read-only. No wallet, no sign-up. Mainnet reads use public Soroban RPC.'}
      </p>
    </form>
  );
}
