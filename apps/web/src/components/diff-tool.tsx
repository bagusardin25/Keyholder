'use client';

import { FileUp, LoaderCircle, Minus, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import type { Change, CodeFacts, DiffReport } from '@keyholder/analyzer';
import { CONTRACT_ID_RE, bytes, shortId } from '@/lib/format';
import { Notice } from './ui';

type Mode = 'live' | 'files';
interface Result {
  baseLabel: string;
  base: CodeFacts;
  candidate: CodeFacts;
  diff: DiffReport;
  sample?: boolean;
}

const MAX = 256 * 1024;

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
  const ids = { id: useId(), base: useId(), cand: useId() };

  const post = useCallback(async (body: Record<string, string>, sample = false) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/diff', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const json = (await res.json()) as Result | { error: { message: string } };
      if (!res.ok || 'error' in json) throw new Error('error' in json ? json.error.message : `HTTP ${res.status}`);
      setResult({ ...json, sample });
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const loadSample = useCallback(async () => {
    const [v1, v2] = await Promise.all(['/fixtures/vault_v1.wasm', '/fixtures/vault_v2.wasm'].map((u) => fetch(u).then((r) => r.blob())));
    await post({ baseWasmBase64: await toBase64(v1!), wasmBase64: await toBase64(v2!) }, true);
  }, [post]);

  useEffect(() => {
    if (autoSample) void loadSample();
  }, [autoSample, loadSample]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!candidate) return setError('Choose the new .wasm file.');
    if (candidate.size > MAX) return setError(`The new Wasm is ${bytes(candidate.size)}; the limit is 256 KB.`);
    if (mode === 'live') {
      const id = contractId.trim().toUpperCase();
      if (!CONTRACT_ID_RE.test(id)) return setError('Enter the live contract ID (56 characters, starts with C).');
      await post({ network, contractId: id, wasmBase64: await toBase64(candidate) });
    } else {
      if (!base) return setError('Choose the base .wasm file.');
      await post({ baseWasmBase64: await toBase64(base), wasmBase64: await toBase64(candidate) });
    }
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <form onSubmit={submit} className="card flex flex-col gap-4 self-start p-5" noValidate>
        <fieldset>
          <legend className="text-[13px] font-medium">Compare against</legend>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-[8px] bg-paper p-1 ring-1 ring-inset ring-line" role="radiogroup">
            {(['live', 'files'] as const).map((m) => (
              <label key={m} className={`cursor-pointer rounded-[6px] px-2 py-1.5 text-center text-[13px] ${mode === m ? 'bg-surface font-medium shadow-sm ring-1 ring-line' : 'text-ink-2'}`}>
                <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
                {m === 'live' ? 'Live contract' : 'Another Wasm file'}
              </label>
            ))}
          </div>
        </fieldset>

        {mode === 'live' ? (
          <div>
            <label htmlFor={ids.id} className="text-[13px] font-medium">
              Live contract ID
            </label>
            <div className="mt-1.5 flex overflow-hidden rounded-[8px] border border-line-strong bg-surface focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
              <input id={ids.id} value={contractId} onChange={(e) => setContractId(e.target.value)} placeholder="C…" spellCheck={false} className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-[13px] outline-none" />
              <select aria-label="Network" value={network} onChange={(e) => setNetwork(e.target.value as 'mainnet' | 'testnet')} className="border-l border-line bg-paper px-2 text-[13px] outline-none">
                <option value="testnet">Testnet</option>
                <option value="mainnet">Mainnet</option>
              </select>
            </div>
          </div>
        ) : (
          <FilePick id={ids.base} label="Base Wasm (current)" file={base} onPick={setBase} />
        )}
        <FilePick id={ids.cand} label="New Wasm (candidate)" file={candidate} onPick={setCandidate} />

        <button type="submit" disabled={busy} className="inline-flex cursor-pointer items-center justify-center gap-1.5 btn-primary rounded-[8px] px-4 py-2.5 text-[14px] font-semibold transition-colors disabled:cursor-progress disabled:opacity-80">
          {busy && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          {busy ? 'Comparing…' : 'Compare powers'}
        </button>
        <div className="border-t border-line pt-4">
          <button type="button" onClick={() => void loadSample()} disabled={busy} className="inline-flex cursor-pointer items-center gap-1.5 text-[13.5px] text-accent hover:underline disabled:opacity-60">
            <RefreshCw aria-hidden="true" className="size-3.5" /> Load the sample: vault v1 → v2
          </button>
          <p className="mt-1 text-[12.5px] text-ink-2">Two Wasm files built from <span className="font-mono">contracts/vault</span>; v2 adds an admin fee setter.</p>
        </div>
      </form>

      <div aria-live="polite" className="min-w-0">
        {error && <Notice tone="fail" title="Could not compare">{error}</Notice>}
        {!error && !result && !busy && (
          <div className="card flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
            <FileUp aria-hidden="true" className="size-6 text-ink-3" />
            <p className="text-[15px] font-medium">No comparison yet</p>
            <p className="max-w-[44ch] text-[14px] text-ink-2">Pick a live contract and a new .wasm, or load the sample to see what a power diff looks like.</p>
          </div>
        )}
        {busy && !result && (
          <div className="card px-6 py-14 text-center text-[14px] text-ink-2">
            <LoaderCircle aria-hidden="true" className="mx-auto mb-2 size-5 animate-spin" /> Parsing both Wasm files and walking their call graphs…
          </div>
        )}
        {result && <DiffView result={result} />}
      </div>
    </div>
  );
}

function FilePick({ id, label, file, onPick }: { id: string; label: string; file: File | null; onPick: (f: File | null) => void }) {
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept=".wasm,application/wasm"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        className="mt-1.5 block w-full cursor-pointer rounded-[8px] border border-dashed border-line-strong bg-paper/60 px-3 py-2.5 text-[13px] text-ink-2 file:mr-3 file:cursor-pointer file:rounded-[6px] file:border-0 file:bg-surface file:px-2 file:py-1 file:text-[13px] file:font-medium file:text-ink file:ring-1 file:ring-line"
      />
      {file && <p className="mt-1 text-[12.5px] text-ink-2">{file.name} · {bytes(file.size)}</p>}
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
  const none = !diff.added.length && !diff.removed.length && !diff.changed.length;
  return (
    <div className="flex animate-rise flex-col gap-4">
      {result.sample && (
        <Notice title="Sample: two local builds of the Keyholder vault fixture">
          vault_v1.wasm → vault_v2.wasm, compiled from <span className="font-mono text-[13px]">contracts/vault</span> with soroban-sdk 30.0.0. v1 is the code of the single-key vault on the Fixtures page; pnpm demo:upgrade makes this very change on testnet.
        </Notice>
      )}
      <section className="card overflow-hidden">
        <div className={`border-b px-5 py-4 ${diff.policyViolations.length ? 'border-fail/30 bg-fail-bg' : 'border-met/25 bg-met-bg'}`}>
          <p className={`text-[13px] font-medium ${diff.policyViolations.length ? 'text-fail' : 'text-met'}`}>
            Policy: {diff.policyViolations.length ? `${diff.policyViolations.length} violation${diff.policyViolations.length === 1 ? '' : 's'} (CLI exits 1)` : 'ok (CLI exits 0)'}
          </p>
          {diff.policyViolations.length > 0 && (
            <ul className="mt-1 list-disc pl-4 font-display text-[16px] font-medium leading-snug text-ink">
              {diff.policyViolations.map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          )}
        </div>
        <dl className="grid gap-px bg-line text-[13px] sm:grid-cols-2">
          <HashCell label={`Base · ${result.baseLabel}`} code={base} />
          <HashCell label="Candidate" code={candidate} />
        </dl>
      </section>

      <section className="card">
        <h2 className="border-b border-line px-5 py-3 text-[15px] font-semibold">Changes</h2>
        {none ? (
          <p className="px-5 py-4 text-[14px] text-ink-2">No power-relevant changes between the two builds.</p>
        ) : (
          <ul className="divide-y divide-line">
            {diff.added.map((c, i) => (
              <ChangeRow key={`a${i}`} sign="+" change={c} />
            ))}
            {diff.removed.map((c, i) => (
              <ChangeRow key={`r${i}`} sign="-" change={c} />
            ))}
            {diff.changed.map((c, i) => (
              <ChangeRow key={`c${i}`} sign="~" change={c} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HashCell({ label, code }: { label: string; code: CodeFacts }) {
  const priv = code.functions.filter((f) => f.privileged).map((f) => f.name);
  return (
    <div className="bg-surface px-5 py-3">
      <dt className="text-ink-2">{label}</dt>
      <dd className="mt-1">
        <span className="font-mono text-[12.5px]" title={code.wasmHash}>
          {shortId(code.wasmHash, 10, 6)}
        </span>
        <span className="text-ink-2"> · {bytes(code.sizeBytes)} · protocol {code.interfaceProtocol ?? '?'}</span>
        <p className="mt-1 text-ink-2">
          Privileged: <span className="font-mono text-[12.5px] text-ink">{priv.join(', ') || 'none'}</span>
        </p>
      </dd>
    </div>
  );
}

function ChangeRow({ sign, change }: { sign: '+' | '-' | '~'; change: Change }) {
  const tone = sign === '+' ? 'text-met bg-met-bg' : sign === '-' ? 'text-fail bg-fail-bg' : 'text-unknown bg-unknown-bg';
  const Icon = sign === '+' ? Plus : sign === '-' ? Minus : RefreshCw;
  return (
    <li className="flex gap-3 px-5 py-3 text-[14px]">
      <span className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] ${tone}`} aria-label={sign === '+' ? 'added' : sign === '-' ? 'removed' : 'changed'}>
        <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] text-ink-2">{KIND_LABEL[change.kind]}</p>
        <p className="break-words font-mono text-[13px]">
          {change.kind === 'privileged_added' || change.kind === 'privileged_removed' ? (
            <>
              {change.subject}() <span className="font-sans text-ink-2">· {change.detail}</span>
            </>
          ) : (
            change.detail
          )}
        </p>
      </div>
    </li>
  );
}
