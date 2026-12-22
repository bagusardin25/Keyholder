'use client';

import type { Change, CodeFacts, DiffReport } from '@keyholder/analyzer';
import { LoaderCircle, Minus, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { bytes, CONTRACT_ID_RE, shortId } from '@/lib/format';
import { ContractIdField } from './contract-id-field';
import { useContractSearch } from './contract-search';
import { CopyButton } from './copy-button';
import { Switch } from './switch';
import { Code, Notice } from './ui';
import { Words } from './words';

type Mode = 'live' | 'files';
interface Result {
  baseLabel: string;
  base: CodeFacts;
  candidate: CodeFacts;
  diff: DiffReport;
  sample?: boolean;
}

const MAX = 256 * 1024;
const COMMAND = 'pnpm keyholder diff <contractId> new.wasm';
const MODES: { value: Mode; label: string }[] = [
  { value: 'live', label: 'Live contract' },
  { value: 'files', label: 'Wasm file' },
];

async function toBase64(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export function DiffTool({ autoSample = false }: { autoSample?: boolean }) {
  const [mode, setMode] = useState<Mode>('live');
  const [contractId, setContractId] = useState('');
  const [network, setNetwork] = useState<'mainnet' | 'testnet'>('testnet');
  const [base, setBase] = useState<File | null>(null);
  const [candidate, setCandidate] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const search = useContractSearch(contractId);
  const ids = { base: useId(), cand: useId() };

  const post = useCallback(async (body: Record<string, string>, sample = false) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/diff', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as Result | { error: { message: string } };
      if (!res.ok || 'error' in json)
        throw new Error('error' in json ? json.error.message : `HTTP ${res.status}`);
      setResult({ ...json, sample });
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const loadSample = useCallback(async () => {
    const [v1, v2] = await Promise.all(
      ['/fixtures/vault_v1.wasm', '/fixtures/vault_v2.wasm'].map((u) => fetch(u).then((r) => r.blob())),
    );
    await post({ baseWasmBase64: await toBase64(v1!), wasmBase64: await toBase64(v2!) }, true);
  }, [post]);

  useEffect(() => {
    if (autoSample) void loadSample();
  }, [autoSample, loadSample]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!candidate) return setError('Choose the new .wasm file.');
    if (candidate.size > MAX)
      return setError(`The new Wasm is ${bytes(candidate.size)}; the limit is 256 KB.`);
    if (mode === 'live') {
      const id = contractId.trim().toUpperCase();
      if (!CONTRACT_ID_RE.test(id))
        return setError('Choose a contract by name, or paste its ID (56 characters, starts with C).');
      await post({ network, contractId: id, wasmBase64: await toBase64(candidate) });
    } else {
      if (!base) return setError('Choose the base .wasm file.');
      await post({ baseWasmBase64: await toBase64(base), wasmBase64: await toBase64(candidate) });
    }
  }

  return (
    <div className="pad grid grid-cols-1 gap-x-14 gap-y-12 py-[clamp(30px,3.6vw,56px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form
        onSubmit={submit}
        className="in-left [--d:300ms] [--far:12vw] flex flex-col gap-8 self-start"
        noValidate
      >
        <div className="self-start">
          <p className="mb-2.5 font-bold">Compare against</p>
          <Switch label="Compare against" value={mode} options={MODES} onChange={setMode} />
        </div>

        {mode === 'live' ? (
          <ContractIdField
            value={contractId}
            onValue={setContractId}
            network={network}
            onNetwork={setNetwork}
            search={search}
            onPick={(entry) => {
              setContractId(entry.id);
              setNetwork(entry.network);
            }}
          />
        ) : (
          <FilePick id={ids.base} label="Current Wasm" file={base} onPick={setBase} />
        )}
        <FilePick id={ids.cand} label="New Wasm" file={candidate} onPick={setCandidate} />

        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <button type="submit" disabled={busy} className="btn">
            {busy && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
            {busy ? 'Comparing' : 'Compare'}
          </button>
          <button
            type="button"
            onClick={() => void loadSample()}
            disabled={busy}
            className="link-strong cursor-pointer disabled:opacity-60"
          >
            Try the sample
          </button>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 border-t border-line pt-6 text-ink-2">
          In CI: <Code>{COMMAND}</Code> <CopyButton value={COMMAND} />
        </p>
      </form>

      <div aria-live="polite" className="in-right min-w-0 [--d:300ms] [--far:12vw]">
        {error && (
          <Notice tone="fail" title="Could not compare">
            {error}
          </Notice>
        )}
        {!error && !result && (
          <div className="grid min-h-[340px] place-items-center rounded-[28px] bg-surface px-8 py-14 text-center">
            {busy ? (
              <p className="font-semibold">Reading both files…</p>
            ) : (
              <p className="max-w-[34ch] text-[21px] leading-snug text-ink-2">
                Added and removed powers will show here. The sample adds an admin fee setter to a vault.
              </p>
            )}
          </div>
        )}
        {result && <DiffView result={result} />}
      </div>
    </div>
  );
}

function FilePick({
  id,
  label,
  file,
  onPick,
}: {
  id: string;
  label: string;
  file: File | null;
  onPick: (f: File | null) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept=".wasm,application/wasm"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        className="mt-2.5 block w-full cursor-pointer rounded-full p-1.5 pr-5 text-ink-2 ring-2 ring-inset ring-line-strong file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-raised file:px-5 file:py-2.5 file:font-semibold file:text-ink"
      />
      {file && (
        <p className="mt-2 text-ink-2">
          {file.name}, {bytes(file.size)}
        </p>
      )}
    </div>
  );
}

const KIND_LABEL: Record<Change['kind'], string> = {
  function_added: 'Function',
  function_removed: 'Function',
  privileged_added: 'Privileged',
  privileged_removed: 'Privileged',
  capability_gained: 'Host capability',
  capability_lost: 'Host capability',
  upgrade_path_added: 'Upgrade path',
  upgrade_path_removed: 'Upgrade path',
  interface_protocol: 'Interface',
  transfer_destination_type: 'Destination type',
};

function DiffView({ result }: { result: Result }) {
  const { diff, base, candidate } = result;
  const rows: [Sign, Change][] = [
    ...diff.added.map((c): [Sign, Change] => ['+', c]),
    ...diff.removed.map((c): [Sign, Change] => ['-', c]),
    ...diff.changed.map((c): [Sign, Change] => ['~', c]),
  ];
  const broken = diff.policyViolations.length;
  return (
    <div>
      <section className={`rounded-[28px] px-8 py-8 ${broken ? 'bg-hot text-night' : 'bg-ink text-paper'}`}>
        <h2 className="display type-2">
          <Words
            text={
              broken
                ? `${broken} change${broken === 1 ? ' breaks' : 's break'} the policy.`
                : 'No change breaks the policy.'
            }
          />
        </h2>
        {broken > 0 && (
          <ul className="mt-5 list-disc space-y-1 pl-5 text-[19px]">
            {diff.policyViolations.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        )}
        <p className="mt-5">In CI, the command exits with code {broken ? 1 : 0}.</p>
      </section>

      <h2 className="display type-3 mb-5 mt-12">Changes</h2>
      {rows.length === 0 ? (
        <p>The two builds have the same powers.</p>
      ) : (
        <ul className="border-b border-line">
          {rows.map(([sign, change], i) => (
            <ChangeRow key={i} sign={sign} change={change} />
          ))}
        </ul>
      )}

      <dl className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2">
        <CodeCell label={`Now: ${result.baseLabel}`} code={base} />
        <CodeCell label="New" code={candidate} />
      </dl>
      {result.sample && (
        <p className="mt-10 max-w-[80ch] border-t border-line pt-6 text-ink-2">
          The sample is two builds of our own vault, <Code>contracts/vault</Code>, with soroban-sdk 30.0.0.
          The first is the code of the single-key vault on the Demos page. <Code>pnpm demo:upgrade</Code>{' '}
          makes this change on testnet.
        </p>
      )}
    </div>
  );
}

function CodeCell({ label, code }: { label: string; code: CodeFacts }) {
  const privileged = code.functions.filter((f) => f.privileged).map((f) => f.name);
  return (
    <div className="min-w-0">
      <dt className="font-bold">{label}</dt>
      <dd className="mt-1.5 text-ink-2">
        <p title={code.wasmHash}>
          <Code>{shortId(code.wasmHash, 10, 6)}</Code>
        </p>
        <p>
          {bytes(code.sizeBytes)}, protocol {code.interfaceProtocol ?? 'unknown'}
        </p>
        <p className="mt-1.5">
          Privileged: <Code>{privileged.join(', ') || 'none'}</Code>
        </p>
      </dd>
    </div>
  );
}

type Sign = '+' | '-' | '~';
const SIGN: Record<Sign, { label: string; cls: string; Icon: typeof Plus }> = {
  '+': { label: 'added', cls: 'bg-hot text-night', Icon: Plus },
  '-': { label: 'removed', cls: 'ring-2 ring-inset ring-line-strong', Icon: Minus },
  '~': { label: 'changed', cls: 'bg-raised', Icon: RefreshCw },
};

function ChangeRow({ sign, change }: { sign: Sign; change: Change }) {
  const { label, cls, Icon } = SIGN[sign];
  const privileged = change.kind === 'privileged_added' || change.kind === 'privileged_removed';
  return (
    <li className="flex gap-4 border-t border-line py-4">
      <span
        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${cls}`}
        role="img"
        aria-label={label}
      >
        <Icon aria-hidden="true" className="size-4" strokeWidth={3} />
      </span>
      <div className="min-w-0">
        <p className="text-ink-2">{KIND_LABEL[change.kind]}</p>
        <p>
          <Code>{privileged ? `${change.subject}()` : change.detail}</Code>
          {privileged && `, ${change.detail}`}
        </p>
      </div>
    </li>
  );
}
