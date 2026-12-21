'use client';

import { ArrowRight, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { CONTRACT_ID_RE } from '@/lib/format';
import { ContractIdField } from './contract-id-field';

export function ContractForm({
  defaultId = '',
  defaultNetwork = 'mainnet',
}: {
  defaultId?: string;
  defaultNetwork?: 'mainnet' | 'testnet';
}) {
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
    if (value.startsWith('G'))
      return setError(
        'That is an account address (G…). Keyholder inspects contracts, whose IDs start with C.',
      );
    if (!CONTRACT_ID_RE.test(value))
      return setError('A contract ID is 56 characters, starts with C, and uses A–Z and 2–7.');
    setError(null);
    startTransition(() => router.push(`/contract/${network}/${value}`));
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-ink">
        Contract ID
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ContractIdField
          id={inputId}
          value={id}
          onValue={(v) => {
            setId(v);
            if (error) setError(null);
          }}
          network={network}
          onNetwork={setNetwork}
          invalid={Boolean(error)}
          describedBy={error ? errorId : undefined}
        />
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          {pending ? 'Reading the ledger…' : 'Inspect'}
          {!pending && <ArrowRight aria-hidden="true" className="size-4" />}
        </button>
      </div>
      <p
        id={errorId}
        role={error ? 'alert' : undefined}
        className={`mt-1.5 min-h-5 text-[13px] ${error ? 'text-fail' : 'text-ink-2'}`}
      >
        {error ?? 'Read-only. No wallet, no sign-up. Mainnet reads use public Soroban RPC.'}
      </p>
    </form>
  );
}
