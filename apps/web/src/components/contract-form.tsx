'use client';

import type { Network } from '@keyholder/analyzer';
import { AlertTriangle, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { CONTRACT_ID_RE } from '@/lib/format';
import { ContractIdField } from './contract-id-field';

/** What is wrong with a pasted contract ID, in words, or null. */
function idProblem(value: string): string | null {
  if (!value) return 'Paste a contract ID. It starts with C.';
  if (value.startsWith('G'))
    return 'That is an account address (G…). Keyholder inspects contracts, whose IDs start with C.';
  if (!CONTRACT_ID_RE.test(value))
    return 'A contract ID is 56 characters, starts with C, and uses A–Z and 2–7.';
  return null;
}

export function ContractForm({
  defaultId = '',
  defaultNetwork = 'mainnet',
}: {
  defaultId?: string;
  defaultNetwork?: Network;
}) {
  const router = useRouter();
  const [id, setId] = useState(defaultId);
  const [network, setNetwork] = useState(defaultNetwork);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const errorId = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = id.trim().toUpperCase();
    const problem = idProblem(value);
    setError(problem);
    if (!problem) startTransition(() => router.push(`/contract/${network}/${value}`));
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <ContractIdField
        value={id}
        onValue={(v) => {
          setId(v);
          if (error) setError(null);
        }}
        network={network}
        onNetwork={setNetwork}
        invalid={Boolean(error)}
        describedBy={error ? errorId : undefined}
      >
        <button type="submit" disabled={pending} className="btn">
          {pending && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
          {pending ? 'Opening' : 'Inspect'}
        </button>
      </ContractIdField>
      {error && (
        <p id={errorId} role="alert" className="mt-3 flex items-start gap-2 font-semibold">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" /> {error}
        </p>
      )}
    </form>
  );
}
