'use client';

import type { Network } from '@keyholder/analyzer';
import { AlertTriangle, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { CONTRACT_ID_RE } from '@/lib/format';
import type { SearchEntry } from '@/lib/search';
import { ContractIdField } from './contract-id-field';
import { useContractSearch } from './contract-search';

/** Why this text opens no contract, in words. */
function problemWith(value: string): string {
  if (!value) return 'Type the name of a project, or paste a contract ID.';
  if (/^G[A-Z2-7]{55}$/.test(value))
    return 'That is an account address (G…). Keyholder inspects contracts, whose IDs start with C.';
  if (value.length > 30) return 'A contract ID is 56 characters, starts with C, and uses A–Z and 2–7.';
  return 'No contract here has that name. Paste its ID instead, it starts with C.';
}

export function ContractForm({
  defaultId = '',
  defaultNetwork = 'mainnet',
  onQuery,
}: {
  defaultId?: string;
  defaultNetwork?: Network;
  /** Told about the text while it is typed, so the map can show what it matches. */
  onQuery?: (text: string) => void;
}) {
  const router = useRouter();
  const [text, setText] = useState(defaultId);
  const [network, setNetwork] = useState(defaultNetwork);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const search = useContractSearch(text);
  const errorId = useId();

  const open = (id: string, on: Network) => startTransition(() => router.push(`/contract/${on}/${id}`));
  function change(value: string) {
    setText(value);
    setError(null);
    onQuery?.(value);
  }
  function pick(entry: SearchEntry) {
    change(entry.name);
    setNetwork(entry.network);
    open(entry.id, entry.network);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = text.trim().toUpperCase();
    const found = search.results[search.active];
    if (CONTRACT_ID_RE.test(value)) open(value, network);
    else if (found) pick(found);
    else setError(problemWith(value));
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <ContractIdField
        value={text}
        onValue={change}
        network={network}
        onNetwork={setNetwork}
        search={search}
        onPick={pick}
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
