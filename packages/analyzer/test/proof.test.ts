import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Networks, rpc } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { buildArgs, NO_ROLE_CALLER, proveUpgrades, readOutcome, type SimOutcome } from '../src/proof.ts';
import { standardsChecklist } from '../src/standards.ts';
import { mainHolder, summarize } from '../src/summary.ts';
import type { CodeFacts, Control, Fn, Power, UpgradeProof } from '../src/types.ts';

/* ---------- Real RPC responses, recorded on mainnet ---------- */

interface Recording {
  contractId: string;
  recordedAt: number;
  response: rpc.Api.RawSimulateTransactionResponse;
}
const recording = (name: string): Recording =>
  JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', `${name}.json`), 'utf8')) as Recording;
const outcome = (name: string): SimOutcome => {
  const r = recording(name);
  return readOutcome(rpc.parseRawSimulation(r.response), r.contractId, r.recordedAt);
};

describe('readOutcome (recorded mainnet simulations)', () => {
  it('sees the code replaced and who had to sign', () => {
    expect(outcome('sim-immediate')).toEqual({
      ok: true,
      signers: ['GCXYXZHRDYGY56JTAQX4EKURGGJLIW2RSIMFADVS5BDK3AT6GZWPLUFY'],
      replacedCode: true,
    });
  });

  it('sees a scheduled upgrade and reads its waiting period', () => {
    // The contract's own get_timelock() returns 172800 seconds.
    expect(outcome('sim-scheduled')).toEqual({
      ok: true,
      signers: ['GCAONGBK5LIVCZZ3N46SJXWGXW3SJJXUWRE3ZYV7KVQ7UIC3JPVXZXPY'],
      replacedCode: false,
      delaySeconds: 172_800,
    });
  });

  it('reports a rejected call with a short reason', () => {
    const o = outcome('sim-rejected');
    expect(o.ok).toBe(false);
    expect(!o.ok && o.error).toMatch(/^Error\(.+\)$/);
  });

  it('ignores a code change in some other contract', () => {
    const r = recording('sim-immediate');
    const o = readOutcome(rpc.parseRawSimulation(r.response), recording('sim-scheduled').contractId, r.recordedAt);
    expect(o.ok && o.replacedCode).toBe(false);
  });
});

/* ---------- Proof logic, with a scripted node ---------- */

const HASH = 'ab'.repeat(32);
const CONTRACT = 'CA526Y2NQWGWVVQ7RFFPGAZMU66PSYJ3UC2MTVAV4ZU7OM5BOPHDXUSG';
const ADMIN = 'GCXYXZHRDYGY56JTAQX4EKURGGJLIW2RSIMFADVS5BDK3AT6GZWPLUFY';
const PAUSER = 'GCAONGBK5LIVCZZ3N46SJXWGXW3SJJXUWRE3ZYV7KVQ7UIC3JPVXZXPY';

const hashArg = { name: 'new_wasm_hash', type: 'bytes_n<32>' };
const callerArg = { name: 'operator', type: 'address' };
const fn = (name: string, inputs: Fn['inputs']): Fn => ({ name, inputs, outputs: [], reaches: [], mayReach: [] });
const codeWith = (functions: Fn[], paths: string[]): CodeFacts => ({
  wasmHash: HASH,
  sizeBytes: 1,
  meta: {},
  imports: ['l.6'],
  capabilities: { replace_code: true, switch_to_external_ref: false, create_executable_tag: false, deploy_contract: false, require_auth: true, verify_ml_dsa: false },
  upgradePaths: paths.map((p) => ({ fn: p, capability: 'replace_code', via: 'direct', authCheckReachable: true })),
  functions,
  callGraphComplete: true,
  isCustomAccount: false,
});

const REPLACED = (...signers: string[]): SimOutcome => ({ ok: true, signers, replacedCode: true });
const REJECTED: SimOutcome = { ok: false, error: 'Error(Contract, #1)' };

/** `node(fn, caller)` answers each simulated call; `caller` is undefined for functions without one. */
async function prove(code: CodeFacts, callers: string[], node: (fn: string, caller: string | undefined) => SimOutcome) {
  return proveUpgrades({
    contractId: CONTRACT,
    wasmHash: HASH,
    code,
    callers,
    passphrase: Networks.PUBLIC,
    simulate: async (tx) => {
      const text = JSON.stringify(tx.toEnvelope().toJSON());
      const name = /"function_name":"([^"]+)"/.exec(text)?.[1] ?? '';
      const caller = [NO_ROLE_CALLER, ...callers].find((a) => text.includes(a));
      return node(name, caller);
    },
  });
}

describe('proveUpgrades', () => {
  const plain = codeWith([fn('upgrade', [hashArg])], ['upgrade']);
  const withCaller = codeWith([fn('upgrade', [hashArg, callerArg])], ['upgrade']);

  it('takes the signer from the simulation when the contract picks it', async () => {
    const [p] = await prove(plain, [PAUSER], () => REPLACED(ADMIN));
    expect(p).toMatchObject({ status: 'proven', step: 'replace', signers: [ADMIN], exhaustive: true });
  });

  it('says anyone when the code is replaced and nobody has to sign', async () => {
    const [p] = await prove(plain, [ADMIN], () => REPLACED());
    expect(p).toMatchObject({ status: 'anyone', signers: [] });
  });

  it('does not call it proof when the call runs without replacing the code', async () => {
    const [p] = await prove(plain, [ADMIN], () => ({ ok: true, signers: [ADMIN], replacedCode: false }));
    expect(p).toMatchObject({ status: 'not_proven', signers: [] });
  });

  it('keeps only the callers the contract accepts, and lists the ones it turns away', async () => {
    const proofs = await prove(withCaller, [ADMIN, PAUSER], (_, c) => (c === ADMIN ? REPLACED(ADMIN) : REJECTED));
    expect(proofs).toHaveLength(1);
    expect(proofs[0]).toMatchObject({ status: 'proven', signers: [ADMIN], exhaustive: false, rejectedCallers: [PAUSER] });
  });

  it('says anyone when a caller with no role gets through on its own signature', async () => {
    const [p] = await prove(withCaller, [ADMIN], (_, c) => REPLACED(c!));
    expect(p).toMatchObject({ status: 'anyone' });
  });

  it('says anyone when the admin address is compared but never asked to sign', async () => {
    const [p] = await prove(withCaller, [ADMIN], (_, c) => (c === ADMIN ? REPLACED() : REJECTED));
    expect(p).toMatchObject({ status: 'anyone', signers: [] });
  });

  it('falls back to the first step of a two-step upgrade', async () => {
    const code = codeWith([fn('apply_upgrade', [callerArg]), fn('commit_upgrade', [callerArg, hashArg])], ['apply_upgrade']);
    const proofs = await prove(code, [ADMIN, PAUSER], (name, c) =>
      name === 'commit_upgrade' && c === ADMIN ? { ok: true, signers: [ADMIN], replacedCode: false, delaySeconds: 259_200 } : REJECTED,
    );
    expect(proofs.map((p) => [p.fn, p.step, p.status])).toEqual([
      ['apply_upgrade', 'replace', 'not_proven'],
      ['commit_upgrade', 'propose', 'proven'],
    ]);
    expect(proofs[1]).toMatchObject({ signers: [ADMIN], rejectedCallers: [PAUSER], delaySeconds: 259_200 });
  });

  it('does not simulate a call whose arguments it cannot fill', async () => {
    const [p] = await prove(codeWith([fn('upgrade', [hashArg, { name: 'cfg', type: 'Config' }])], ['upgrade']), [ADMIN], () => {
      throw new Error('must not be called');
    });
    expect(p).toMatchObject({ status: 'not_proven' });
    expect(p!.detail).toContain('cfg: Config');
    expect(p!.txXdr).toBeUndefined();
  });

  it('fills hash, caller and optional arguments', () => {
    const built = buildArgs(fn('upgrade', [hashArg, callerArg, { name: 'note', type: 'option<string>' }]), HASH, ADMIN);
    expect('args' in built && built.args.map((a) => a.type)).toEqual(['scvBytes', 'scvAddress', 'scvVoid']);
  });
});

/* ---------- What the report says ---------- */

const key: Control = { type: 'single_key', required: 1, total: 1, thresholds: { low: 0, med: 0, high: 0 }, signers: [] };
const twoOfThree: Control = { type: 'multisig', required: 2, total: 3, thresholds: { low: 2, med: 2, high: 2 }, signers: [] };
const power = (address: string, role: Power['role'], control: Control): Power => ({ address, role, control, foundAt: role, storage: 'instance', evidence: [] });
const proof = (p: Partial<UpgradeProof>): UpgradeProof => ({ fn: 'upgrade', step: 'replace', status: 'proven', signers: [], exhaustive: true, rejectedCallers: [], detail: '', ...p });
const wasm = { kind: 'wasm', wasmHash: HASH } as const;

describe('summary and standards with proofs', () => {
  const code = codeWith([fn('upgrade', [hashArg])], ['upgrade']);
  const powers = [power(PAUSER, 'admin', key), power(ADMIN, 'admin', twoOfThree)];
  const line = (id: string, proofs: UpgradeProof[]) => standardsChecklist({ executable: wasm, code, functions: code.functions, powers, proofs }).find((l) => l.id === id)!;

  it('names the proven signer, not every admin-like key', () => {
    const proofs = [proof({ signers: [{ address: ADMIN, control: twoOfThree }] })];
    expect(summarize(wasm, code, powers, proofs)).toMatchObject({
      basis: 'simulation',
      changedBy: '2 of 3 keys',
      headline: '2 of 3 keys can replace this contract’s code at once, via upgrade().',
    });
    expect(line('upgrade-path', proofs).status).toBe('met');
    expect(mainHolder({ powers, proofs })?.address).toBe(ADMIN);
  });

  it('marks a proven single key as not met', () => {
    const proofs = [proof({ signers: [{ address: PAUSER, control: key }] })];
    expect(line('upgrade-path', proofs).status).toBe('not_met');
    expect(line('timelock', proofs).status).toBe('not_met');
  });

  it('reports the waiting period instead of a missing timelock', () => {
    const proofs = [proof({ step: 'propose', delaySeconds: 172_800, signers: [{ address: PAUSER, control: key }] })];
    expect(summarize(wasm, code, powers, proofs)).toMatchObject({ basis: 'simulation', changedBy: '1 key, after 2 days' });
    expect(line('timelock', proofs).status).toBe('met');
  });

  it('says likely, and withholds a verdict, when nothing was proven', () => {
    const proofs = [proof({ status: 'not_proven' })];
    const s = summarize(wasm, code, powers, proofs);
    expect(s.basis).toBe('storage');
    expect(s.changedBy).toMatch(/^likely /);
    expect(line('upgrade-path', proofs).status).toBe('unknown');
    expect(line('timelock', proofs).status).toBe('unknown');
  });
});
