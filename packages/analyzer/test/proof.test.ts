import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Networks, rpc, StrKey } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import {
  buildArgs,
  NO_ROLE_CALLER,
  proveFleet,
  proveThrough,
  proveUpgrades,
  readOutcome,
  type SimOutcome,
} from '../src/proof.ts';
import { standardsChecklist } from '../src/standards.ts';
import { atOnceThrough, chainDelay, describeControl, mainHolder, summarize } from '../src/summary.ts';
import type { CodeFacts, Control, Controller, Fn, Power, UpgradeProof } from '../src/types.ts';

/* ---------- Real RPC responses, recorded on mainnet ---------- */

interface Recording {
  contractId: string;
  target?: string;
  signer?: string;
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

  it('sees that a call stored the code hash it was given', () => {
    const r = recording('sim-scheduled');
    const read = (newCode: string) =>
      readOutcome(rpc.parseRawSimulation(r.response), r.contractId, r.recordedAt, { newCode });
    expect(read('e9fb63faab03deb3a2a18cb70dbb0353ac15257fd1658dc33def766b32e8c321')).toMatchObject({
      storedCode: true,
    });
    expect(read('00'.repeat(32))).not.toHaveProperty('storedCode');
  });

  it('ignores a code change in some other contract', () => {
    const r = recording('sim-immediate');
    const o = readOutcome(
      rpc.parseRawSimulation(r.response),
      recording('sim-scheduled').contractId,
      r.recordedAt,
    );
    expect(o.ok && o.replacedCode).toBe(false);
  });
});

describe('readOutcome for a CAP-85 owner (recorded testnet simulation)', () => {
  const r = recording('sim-fleet-publish');
  const read = (tag: string | undefined) =>
    readOutcome(
      rpc.parseRawSimulation(r.response),
      r.contractId,
      r.recordedAt,
      tag === undefined ? {} : { tag },
    );

  it('counts rewriting the tag as replacing the code', () => {
    expect(read('vault')).toEqual({ ok: true, signers: [r.signer], replacedCode: true });
  });

  it('does not count another tag, or a contract that was not asked about', () => {
    expect(read('other')).toMatchObject({ replacedCode: false });
    expect(read(undefined)).toMatchObject({ replacedCode: false });
  });
});

describe('readOutcome one step up (recorded mainnet simulation)', () => {
  const r = recording('sim-through-manager');
  const sim = rpc.parseRawSimulation(r.response);

  it('sees that a call on the manager replaced the code of the contract it manages', () => {
    expect(readOutcome(sim, r.contractId, r.recordedAt, { target: r.target! })).toEqual({
      ok: true,
      signers: [r.signer],
      replacedCode: true,
    });
  });

  it('does not take that for a change of the manager itself', () => {
    expect(readOutcome(sim, r.contractId, r.recordedAt)).toMatchObject({ replacedCode: false });
  });
});

/* ---------- Proof logic, with a scripted node ---------- */

const HASH = 'ab'.repeat(32);
const CONTRACT = 'CA526Y2NQWGWVVQ7RFFPGAZMU66PSYJ3UC2MTVAV4ZU7OM5BOPHDXUSG';
const ADMIN = 'GCXYXZHRDYGY56JTAQX4EKURGGJLIW2RSIMFADVS5BDK3AT6GZWPLUFY';
const PAUSER = 'GCAONGBK5LIVCZZ3N46SJXWGXW3SJJXUWRE3ZYV7KVQ7UIC3JPVXZXPY';

const hashArg = { name: 'new_wasm_hash', type: 'bytes_n<32>' };
const callerArg = { name: 'operator', type: 'address' };
const fn = (name: string, inputs: Fn['inputs']): Fn => ({
  name,
  inputs,
  outputs: [],
  reaches: [],
  mayReach: [],
});
const codeWith = (functions: Fn[], paths: string[]): CodeFacts => ({
  wasmHash: HASH,
  sizeBytes: 1,
  meta: {},
  imports: ['l.6'],
  capabilities: {
    replace_code: true,
    switch_to_external_ref: false,
    create_executable_tag: false,
    deploy_contract: false,
    require_auth: true,
    verify_ml_dsa: false,
  },
  upgradePaths: paths.map((p) => ({
    fn: p,
    capability: 'replace_code',
    via: 'direct',
    authCheckReachable: true,
  })),
  functions,
  callGraphComplete: true,
  isCustomAccount: false,
});

const REPLACED = (...signers: string[]): SimOutcome => ({ ok: true, signers, replacedCode: true });
const REJECTED: SimOutcome = { ok: false, error: 'Error(Contract, #1)' };

/** `node(fn, caller)` answers each simulated call; `caller` is undefined for functions without one. */
async function prove(
  code: CodeFacts,
  callers: string[],
  node: (fn: string, caller: string | undefined) => SimOutcome,
) {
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
    const proofs = await prove(withCaller, [ADMIN, PAUSER], (_, c) =>
      c === ADMIN ? REPLACED(ADMIN) : REJECTED,
    );
    expect(proofs).toHaveLength(1);
    expect(proofs[0]).toMatchObject({
      status: 'proven',
      signers: [ADMIN],
      exhaustive: false,
      rejectedCallers: [PAUSER],
    });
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
    const code = codeWith(
      [fn('apply_upgrade', [callerArg]), fn('commit_upgrade', [callerArg, hashArg])],
      ['apply_upgrade'],
    );
    const proofs = await prove(code, [ADMIN, PAUSER], (name, c) =>
      name === 'commit_upgrade' && c === ADMIN
        ? { ok: true, signers: [ADMIN], replacedCode: false, delaySeconds: 259_200 }
        : REJECTED,
    );
    expect(proofs.map((p) => [p.fn, p.step, p.status])).toEqual([
      ['apply_upgrade', 'replace', 'not_proven'],
      ['commit_upgrade', 'propose', 'proven'],
    ]);
    expect(proofs[1]).toMatchObject({ signers: [ADMIN], rejectedCallers: [PAUSER], delaySeconds: 259_200 });
  });

  it('does not take a call for the first step when it stores neither a time nor the new code', async () => {
    const code = codeWith([fn('apply_upgrade', []), fn('cancel_upgrade', [hashArg])], ['apply_upgrade']);
    const cancel = (stored: object) =>
      prove(code, [ADMIN], (name) =>
        name === 'cancel_upgrade' ? { ok: true, signers: [ADMIN], replacedCode: false, ...stored } : REJECTED,
      );
    expect((await cancel({})).map((p) => p.status)).toEqual(['not_proven', 'not_proven']);
    expect((await cancel({ storedCode: true })).map((p) => p.status)).toEqual(['not_proven', 'proven']);
  });

  it('tries many role holders, and says so when there are more', async () => {
    const holders = Array.from({ length: 23 }, (_, i) =>
      StrKey.encodeEd25519PublicKey(Buffer.alloc(32, i + 1)),
    );
    const [few] = await prove(withCaller, holders.slice(0, 7), (_, c) =>
      c === holders[6] ? REPLACED(c!) : REJECTED,
    );
    expect(few).toMatchObject({ status: 'proven', signers: [holders[6]] });
    expect(few!.rejectedCallers).toHaveLength(6);
    expect(few!.detail).not.toContain('not tried');

    const [many] = await prove(withCaller, holders, () => REJECTED);
    expect(many!.rejectedCallers).toHaveLength(20);
    expect(many!.detail).toContain('3 more role holder(s) were not tried');
  });

  it('names the upgrade functions that it did not simulate', async () => {
    const names = ['migrate', 'upgrade', 'upgrade_a', 'upgrade_b'];
    const proofs = await prove(
      codeWith(
        names.map((n) => fn(n, [hashArg])),
        names,
      ),
      [ADMIN],
      () => REPLACED(ADMIN),
    );
    expect(proofs.map((p) => p.status)).toEqual(['proven', 'proven', 'proven', 'not_proven']);
    expect(proofs[3]).toMatchObject({ fn: 'upgrade_b' });
    expect(proofs[3]!.detail).toContain('Not simulated');
  });

  it('marks a finishing call that works now as a prepared upgrade, and still proves the first step', async () => {
    const code = codeWith(
      [fn('apply_upgrade', [callerArg]), fn('commit_upgrade', [callerArg, hashArg])],
      ['apply_upgrade'],
    );
    const proofs = await prove(code, [ADMIN], (name, c) =>
      c !== ADMIN
        ? REJECTED
        : name === 'apply_upgrade'
          ? REPLACED(ADMIN)
          : { ok: true, signers: [ADMIN], replacedCode: false, delaySeconds: 259_200 },
    );
    expect(proofs.map((p) => [p.fn, p.step, p.status, Boolean(p.pending)])).toEqual([
      ['apply_upgrade', 'replace', 'proven', true],
      ['commit_upgrade', 'propose', 'proven', false],
    ]);
  });

  it('finds the first step when it is called upgrade and another function applies it', async () => {
    const code = codeWith([fn('execute_upgrade', []), fn('upgrade', [hashArg])], ['execute_upgrade']);
    const proofs = await prove(code, [ADMIN], (name) =>
      name === 'upgrade'
        ? { ok: true, signers: [ADMIN], replacedCode: false, delaySeconds: 172_800 }
        : REJECTED,
    );
    expect(proofs.map((p) => [p.fn, p.step, p.status, p.delaySeconds])).toEqual([
      ['execute_upgrade', 'replace', 'not_proven', undefined],
      ['upgrade', 'propose', 'proven', 172_800],
    ]);
  });

  it('tries the prepared code when the contract refuses the live one', async () => {
    const prepared = 'cd'.repeat(32);
    const [p] = await proveUpgrades({
      contractId: CONTRACT,
      wasmHash: HASH,
      code: codeWith([fn('upgrade', [hashArg])], ['upgrade']),
      callers: [],
      prepared,
      passphrase: Networks.PUBLIC,
      simulate: async (tx) =>
        JSON.stringify(tx.toEnvelope().toJSON()).includes(prepared) ? REPLACED(ADMIN) : REJECTED,
    });
    expect(p).toMatchObject({ status: 'proven', pending: true });
    expect(p!.detail).toContain('already prepared on the ledger');
  });

  it('does not simulate a call whose arguments it cannot fill', async () => {
    const [p] = await prove(
      codeWith([fn('upgrade', [hashArg, { name: 'cfg', type: 'Config' }])], ['upgrade']),
      [ADMIN],
      () => {
        throw new Error('must not be called');
      },
    );
    expect(p).toMatchObject({ status: 'not_proven' });
    expect(p!.detail).toContain('cfg: Config');
    expect(p!.txXdr).toBeUndefined();
  });

  it('proves who can rewrite a fleet tag, and drops functions that only read it', async () => {
    const tagged = (name: string, inputs: Fn['inputs']): Fn => ({
      ...fn(name, inputs),
      reaches: ['create_executable_tag'],
    });
    const tag = { name: 'tag', type: 'string' };
    const owner = codeWith(
      [
        tagged('current', [tag]),
        tagged('deploy_vault', [tag, { name: 'salt', type: 'bytes_n<32>' }]),
        tagged('publish', [tag, hashArg]),
      ],
      [],
    );
    const called: string[] = [];
    const proofs = await proveFleet({
      contractId: CONTRACT,
      wasmHash: HASH,
      code: owner,
      callers: [ADMIN],
      passphrase: Networks.PUBLIC,
      tag: 'vault',
      simulate: async (tx) => {
        const text = JSON.stringify(tx.toEnvelope().toJSON());
        const name = /"function_name":"([^"]+)"/.exec(text)![1]!;
        called.push(name);
        expect(text).toContain('{"string":"vault"}');
        return { ok: true, signers: [ADMIN], replacedCode: name === 'publish' };
      },
    });
    expect(called.sort()).toEqual(['deploy_vault', 'publish']);
    expect(proofs).toHaveLength(1);
    expect(proofs[0]).toMatchObject({ fn: 'publish', status: 'proven', signers: [ADMIN] });
  });

  it('tells the contract to act on from the caller when both are addresses', () => {
    const built = buildArgs(
      fn('schedule', [{ name: 'proposer', type: 'address' }, { name: 'target', type: 'address' }, hashArg]),
      HASH,
      ADMIN,
      { target: CONTRACT },
    );
    const text = 'args' in built ? built.args.map((a) => JSON.stringify(a.toJSON())) : [];
    expect(text[0]).toContain(ADMIN);
    expect(text[1]).toContain(CONTRACT);
  });

  it('proves who makes another contract change the code, and drops calls that do not', async () => {
    const manager = codeWith(
      [
        fn('upgrade_vault', [{ name: 'vault', type: 'address' }, hashArg]),
        fn('set_code_label', [hashArg]),
        fn('deposit', [hashArg]),
      ],
      [],
    );
    const called: string[] = [];
    const proofs = await proveThrough({
      contractId: recording('sim-through-manager').contractId,
      target: CONTRACT,
      wasmHash: HASH,
      code: manager,
      callers: [ADMIN],
      passphrase: Networks.PUBLIC,
      simulate: async (tx) => {
        const name = /"function_name":"([^"]+)"/.exec(JSON.stringify(tx.toEnvelope().toJSON()))![1]!;
        called.push(name);
        return { ok: true, signers: [ADMIN], replacedCode: name === 'upgrade_vault' };
      },
    });
    expect(called.sort()).toEqual(['set_code_label', 'upgrade_vault']);
    expect(proofs.map((p) => [p.fn, p.status, p.signers])).toEqual([['upgrade_vault', 'proven', [ADMIN]]]);
  });

  it('fills hash, caller and optional arguments', () => {
    const built = buildArgs(
      fn('upgrade', [hashArg, callerArg, { name: 'note', type: 'option<string>' }]),
      HASH,
      ADMIN,
    );
    expect('args' in built && built.args.map((a) => a.type)).toEqual(['scvBytes', 'scvAddress', 'scvVoid']);
  });
});

/* ---------- What the report says ---------- */

const key: Control = {
  type: 'single_key',
  required: 1,
  total: 1,
  thresholds: { low: 0, med: 0, high: 0 },
  signers: [],
};
const twoOfThree: Control = {
  type: 'multisig',
  required: 2,
  total: 3,
  thresholds: { low: 2, med: 2, high: 2 },
  signers: [],
};
const power = (address: string, role: Power['role'], control: Control): Power => ({
  address,
  role,
  control,
  foundAt: role,
  storage: 'instance',
  evidence: [],
});
const proof = (p: Partial<UpgradeProof>): UpgradeProof => ({
  fn: 'upgrade',
  step: 'replace',
  status: 'proven',
  signers: [],
  exhaustive: true,
  rejectedCallers: [],
  detail: '',
  ...p,
});
const wasm = { kind: 'wasm', wasmHash: HASH } as const;

describe('summary and standards with proofs', () => {
  const code = codeWith([fn('upgrade', [hashArg])], ['upgrade']);
  const powers = [power(PAUSER, 'admin', key), power(ADMIN, 'admin', twoOfThree)];
  const line = (id: string, proofs: UpgradeProof[]) =>
    standardsChecklist({ executable: wasm, code, functions: code.functions, powers, proofs }).find(
      (l) => l.id === id,
    )!;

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
    const proofs = [
      proof({ step: 'propose', delaySeconds: 172_800, signers: [{ address: PAUSER, control: key }] }),
    ];
    expect(summarize(wasm, code, powers, proofs)).toMatchObject({
      basis: 'simulation',
      changedBy: '1 key, after 2 days',
    });
    expect(line('timelock', proofs).status).toBe('met');
  });

  it('does not call a timelock a limit when a function may skip its delay', () => {
    const timelock: Control = { type: 'contract', contractKind: 'timelock', reason: '', delaySeconds: 300 };
    const signedBy = (control: Control) => [proof({ signers: [{ address: CONTRACT, control }] })];
    expect(line('upgrade-path', signedBy(timelock)).status).toBe('met');
    const open = signedBy({ ...timelock, bypassFn: 'bypasser_execute_batch' });
    expect(line('upgrade-path', open)).toMatchObject({ status: 'unknown' });
    expect(line('timelock', open).because).toContain('bypasser_execute_batch()');
  });

  it('does not say that whoever starts an upgrade can finish it, when others must approve', () => {
    const proofs = [
      proof({
        fn: 'propose_upgrade',
        step: 'propose',
        delaySeconds: 86_400,
        signers: [{ address: PAUSER, control: key }],
      }),
    ];
    const voting = codeWith([fn('propose_upgrade', [hashArg]), fn('approve_upgrade', [callerArg])], []);
    voting.capabilities.replace_code = true;
    const s = summarize(wasm, voting, powers, proofs);
    expect(s.changedBy).toBe('1 key to start, more may have to approve, after 1 day');
    expect(s.headline).toContain('approve_upgrade()');
    const path = standardsChecklist({
      executable: wasm,
      code: voting,
      functions: voting.functions,
      powers,
      proofs,
    }).find((l) => l.id === 'upgrade-path')!;
    expect(path.status).toBe('unknown');
  });

  it('puts the general rule first and mentions a prepared upgrade', () => {
    const proofs = [
      proof({ fn: 'apply_upgrade', pending: true, signers: [{ address: PAUSER, control: key }] }),
      proof({
        fn: 'commit_upgrade',
        step: 'propose',
        delaySeconds: 259_200,
        signers: [{ address: PAUSER, control: key }],
      }),
    ];
    const s = summarize(wasm, code, powers, proofs);
    expect(s.changedBy).toBe('1 key, after 3 days');
    expect(s.headline).toContain(
      'An upgrade is already prepared: 1 key can finish it now via apply_upgrade().',
    );
  });

  it('does not present finishing a prepared upgrade as the general rule', () => {
    const s = summarize(wasm, code, powers, [
      proof({ fn: 'apply_upgrade', pending: true, signers: [{ address: PAUSER, control: key }] }),
    ]);
    expect(s.changedBy).toBe('1 key, to finish a prepared upgrade');
    expect(s.headline).toBe(
      'An upgrade is already prepared, and 1 key can finish it now via apply_upgrade().',
    );
  });

  it('says when a timelock counts its delay in ledgers', () => {
    const c: Control = {
      type: 'contract',
      contractKind: 'timelock',
      reason: '',
      delayLedgers: 12,
      delaySeconds: 60,
    };
    expect(describeControl(c)).toBe('a timelock contract (delay of 12 ledgers, about 1 min)');
  });

  it('says that a fleet owner changes every contract on the tag', () => {
    const ref = { kind: 'external_ref', owner: CONTRACT, tag: 'vault', resolvedWasmHash: HASH } as const;
    const s = summarize(ref, code, powers, [
      proof({ fn: 'publish', owner: CONTRACT, signers: [{ address: PAUSER, control: key }] }),
    ]);
    expect(s).toMatchObject({
      codeCanChange: 'fleet',
      basis: 'simulation',
      changedBy: '1 key, through the fleet owner',
    });
    expect(s.headline).toContain('every contract that follows CAP-85 owner');
  });

  it('names the delay of a timelock contract that has to sign', () => {
    const timelock: Control = { type: 'contract', contractKind: 'timelock', reason: '', delaySeconds: 300 };
    const proofs = [proof({ signers: [{ address: CONTRACT, control: timelock }] })];
    expect(summarize(wasm, code, powers, proofs).headline).toBe(
      'A timelock contract (5 min delay) can replace this contract’s code via upgrade().',
    );
    expect(line('timelock', proofs).status).toBe('met');
  });

  it('says who is behind a contract that signs, and what is only likely', () => {
    const other: Control = { type: 'contract', contractKind: 'unknown', reason: '' };
    const proofs = [proof({ signers: [{ address: CONTRACT, control: other }] })];
    const step = (c: Partial<Controller>): Controller => ({
      contractId: CONTRACT,
      basis: 'simulation',
      by: '1 key',
      signers: [],
      detail: '',
      ...c,
    });
    const by = (cs: Controller[]) => summarize(wasm, code, powers, proofs, cs).changedBy;
    expect(by([step({ fn: 'upgrade_vault' })])).toBe('1 key, through another contract');
    expect(by([step({ basis: 'getters', by: '5 of 9 signers' })])).toBe(
      '5 of 9 signers, through another contract',
    );
    expect(by([step({ basis: 'storage' })])).toBe('another contract, likely run by 1 key');
    expect(by([step({ basis: 'none', by: 'unknown' })])).toBe('another contract');
    expect(by([step({ by: 'a timelock contract', fn: 'upgrade_pool' }), step({ basis: 'storage' })])).toBe(
      'a timelock contract, through another contract, likely run by 1 key',
    );
    // A step after a guess is not known either, and its delay is not reported.
    const afterGuess = [
      step({ basis: 'storage', by: 'a timelock contract' }),
      step({ fn: 'propose', delaySeconds: 300 }),
    ];
    expect(by(afterGuess)).toBe('another contract, likely run by a timelock contract');
    expect(chainDelay(afterGuess)).toBeUndefined();
    expect(
      summarize(wasm, code, powers, proofs, [step({ basis: 'getters', by: '5 of 9 signers' })]).headline,
    ).toContain('own functions report the 5 of 9 signers; this is not checked');
    expect(summarize(wasm, code, powers, proofs, [step({ fn: 'propose', delaySeconds: 300 })]).headline).toBe(
      '1 key, through another contract, can replace this contract’s code via upgrade(). The change then waits about 5 min.',
    );
  });

  it('judges the accounts behind a contract that signs only when they were proven', () => {
    const other: Control = { type: 'contract', contractKind: 'unknown', reason: '' };
    const owned: Power[] = [{ ...powers[0]!, address: CONTRACT, control: other }];
    const proofs = [proof({ signers: [{ address: CONTRACT, control: other }] })];
    const key: Control = { type: 'single_key', required: 1, total: 1 } as Control;
    const verdicts = (basis: Controller['basis'], signers: Controller['signers']) =>
      standardsChecklist({
        executable: wasm,
        code,
        functions: code.functions,
        powers: owned,
        proofs,
        controllers: [{ contractId: CONTRACT, basis, by: '5 of 9 signers', signers, detail: '' }],
      })
        .filter((l) => l.id === 'upgrade-path' || l.id === 'multisig')
        .map((l) => l.status);
    expect(verdicts('simulation', [{ address: ADMIN, control: key }])).toEqual(['not_met', 'not_met']);
    expect(verdicts('storage', [{ address: ADMIN, control: key }])).toEqual(['unknown', 'unknown']);
    expect(verdicts('getters', [])).toEqual(['unknown', 'unknown']);

    // "At once" needs accounts at the end, every step simulated, and no wait on the way.
    const chain = (c: Partial<Controller>): Controller[] => [
      {
        contractId: CONTRACT,
        basis: 'simulation',
        by: '1 key',
        signers: [{ address: ADMIN, control: key }],
        detail: '',
        ...c,
      },
    ];
    const timelock: Control = { type: 'contract', contractKind: 'timelock', reason: '', delaySeconds: 60 };
    expect(atOnceThrough(proofs, chain({}))).toBe(true);
    expect(atOnceThrough(proofs, chain({ basis: 'storage' }))).toBe(false);
    expect(atOnceThrough(proofs, chain({ delaySeconds: 300 }))).toBe(false);
    expect(atOnceThrough(proofs, chain({ signers: [{ address: CONTRACT, control: timelock }] }))).toBe(false);
    expect(atOnceThrough([proof({ signers: [{ address: CONTRACT, control: timelock }] })], chain({}))).toBe(
      false,
    );
    expect(atOnceThrough(proofs, [])).toBe(false);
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
