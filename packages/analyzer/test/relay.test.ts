import { Address, StrKey, xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { buildCall, NO_ROLE_CALLER, readCall, type SimOutcome } from '../src/proof.ts';
import { proveRelay, type RelayArgs, wrapCall } from '../src/relay.ts';
import { groupedSignerSet, storedSignerSet } from '../src/signer-set.ts';
import type { Fn } from '../src/types.ts';

const PASS = 'Test SDF Network ; September 2015';
const id = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const account = (n: number) => StrKey.encodeEd25519PublicKey(Buffer.alloc(32, n));
const [TARGET, MULTISIG] = [id(1), id(2)] as const;
const [ALICE, BOB, STRANGER] = [account(3), account(4), account(5)] as const;
const HASH = xdr.ScVal.scvBytes(Buffer.alloc(32, 9));
const call = { contractId: TARGET, fn: 'upgrade', args: [HASH] };
const sym = (s: string) => xdr.ScVal.scvSymbol(s);
const adr = (s: string) => new Address(s).toScVal();
const fn = (name: string, inputs: Record<string, string>): Fn => ({
  name,
  inputs: Object.entries(inputs).map(([n, type]) => ({ name: n, type })),
  outputs: [],
  reaches: [],
  mayReach: [],
});
const map = (o: Record<string, xdr.ScVal>) =>
  xdr.ScVal.scvMap(Object.entries(o).map(([k, val]) => new xdr.ScMapEntry({ key: sym(k), val })));
const spec = { structs: [], unions: [], call, names: [] };

const INVOKE = fn('invoke', {
  caller: 'address',
  contract: 'address',
  fn_name: 'symbol',
  args: 'vec<val>',
  auth_entries: 'vec<InvokerContractAuthEntry>',
});

describe('wrapCall', () => {
  it('puts the contract, the function and its arguments where the spec asks for them', () => {
    expect(wrapCall(INVOKE, spec, ALICE)).toEqual([
      adr(ALICE),
      adr(TARGET),
      sym('upgrade'),
      xdr.ScVal.scvVec([HASH]),
      xdr.ScVal.scvVec([]),
    ]);
  });

  it('finds the call inside a list in a struct, as a timelock takes it', () => {
    const schedule = fn('schedule_batch', {
      caller: 'address',
      calls: 'Calls',
      salt: 'bytes_n<32>',
      delay: 'u64',
    });
    const structs = [
      { name: 'Calls', fields: [{ name: 'inner', type: 'vec<Call>' }] },
      {
        name: 'Call',
        fields: [
          { name: 'args_xdr', type: 'bytes' },
          { name: 'function', type: 'symbol' },
          { name: 'target', type: 'address' },
        ],
      },
    ];
    const args = wrapCall(schedule, { ...spec, structs, delay: 300 }, ALICE)!;
    expect(args[1]).toEqual(
      map({
        inner: xdr.ScVal.scvVec([
          map({
            args_xdr: xdr.ScVal.scvBytes(xdr.ScVal.scvVec([HASH]).toXDR()),
            function: sym('upgrade'),
            target: adr(TARGET),
          }),
        ]),
      }),
    );
    expect(args[3]).toEqual(xdr.ScVal.scvU64(300n));
  });

  it('takes a fixed operation only when it is named after the call', () => {
    const propose = fn('propose', { proposer: 'address', op: 'Operation' });
    const unions = [
      {
        name: 'Operation',
        voidCases: ['Pause'],
        tupleCases: [
          { name: 'UpgradePool', types: ['bytes_n<32>'] },
          { name: 'UpgradeController', types: ['bytes_n<32>'] },
        ],
      },
    ];
    const op = (names: string[]) => wrapCall(propose, { ...spec, unions, names }, ALICE)?.[1];
    expect(op(['Controller'])).toEqual(xdr.ScVal.scvVec([sym('UpgradeController'), HASH]));
    expect(op([])).toBeUndefined();
  });

  it('leaves functions alone that do not carry a call', () => {
    expect(
      wrapCall(fn('transfer', { from: 'address', to: 'address', amount: 'i128' }), spec, ALICE),
    ).toBeUndefined();
    expect(wrapCall(fn('set_admin', { admin: 'address' }), spec, ALICE)).toBeUndefined();
  });
});

describe('proveRelay', () => {
  const accept = (caller: string, more: Partial<Extract<SimOutcome, { ok: true }>> = {}): SimOutcome => ({
    ok: true,
    signers: [caller],
    replacedCode: false,
    storedCode: true,
    ...more,
  });
  const prove = (answer: (caller: string) => SimOutcome, callers = [ALICE, BOB, STRANGER]) =>
    proveRelay({
      ...spec,
      contractId: MULTISIG,
      functions: [INVOKE],
      callers,
      passphrase: PASS,
      simulate: async (tx) => answer(Address.fromScVal(readCall(tx.toXDR(), PASS).args[0]!).toString()),
    } satisfies RelayArgs);
  const refused: SimOutcome = { ok: false, error: 'Error(Contract, #8)' };

  it('names the callers that the contract took the call from', async () => {
    const [proof] = await prove((c) => (c === ALICE || c === BOB ? accept(c) : refused));
    expect(proof).toMatchObject({ fn: 'invoke', runs: 'later', callers: [ALICE, BOB], rejected: 2 });
  });

  it('proves nothing when an address with no role gets through too', async () => {
    expect(await prove(accept)).toEqual([]);
  });

  it('proves nothing when the call changed nothing, or did not ask its caller to sign', async () => {
    const unless = (o: (c: string) => SimOutcome) => prove((c) => (c === NO_ROLE_CALLER ? refused : o(c)));
    expect(await unless(() => ({ ok: true, signers: [ALICE], replacedCode: false }))).toEqual([]);
    expect(await unless(() => accept('someone else'))).toEqual([]);
  });

  it('tells a call that runs now from one that has to wait', async () => {
    const one = (more: Parameters<typeof accept>[1]) =>
      prove((c) => (c === ALICE ? accept(c, more) : refused));
    expect((await one({ replacedCode: true }))[0]).toMatchObject({ runs: 'now' });
    expect((await one({ delaySeconds: 300 }))[0]).toMatchObject({ runs: 'later', delaySeconds: 300 });
  });
});

describe('signer sets', () => {
  const owners = xdr.ScVal.scvMap(
    [ALICE, BOB].map((a) => new xdr.ScMapEntry({ key: adr(a), val: xdr.ScVal.scvVoid() })),
  );
  const entry = (name: string, val: xdr.ScVal) => ({ key: xdr.ScVal.scvVec([sym(name)]), val });
  const u32 = (n: number) => xdr.ScVal.scvU32(n);

  it('reads owners and a threshold that are stored together', () => {
    expect(storedSignerSet([entry('Config', map({ owners, threshold: u32(2) }))])).toEqual({
      required: 2,
      total: 2,
      members: [ALICE, BOB],
      from: 'Config',
    });
    const list = xdr.ScVal.scvVec([adr(ALICE), adr(BOB)]);
    expect(storedSignerSet([entry('Signers', list), entry('Threshold', u32(1))])).toMatchObject({
      required: 1,
      total: 2,
    });
  });

  it('does not take a threshold that the signers cannot reach, or a list of something else', () => {
    expect(storedSignerSet([entry('Config', map({ owners, threshold: u32(3) }))])).toBeUndefined();
    expect(storedSignerSet([entry('Config', map({ owners, threshold: u32(0) }))])).toBeUndefined();
    const numbers = xdr.ScVal.scvVec([u32(1), u32(2)]);
    expect(storedSignerSet([entry('Signers', numbers), entry('Threshold', u32(1))])).toBeUndefined();
  });

  it('counts the fewest signers through groups of groups', () => {
    const signers = (...groups: number[]) => groups.map((group) => ({ group }));
    // The root needs both groups: 2 of the 3 in group 1, and 1 of the 2 in group 2.
    expect(
      groupedSignerSet({
        signers: signers(1, 1, 1, 2, 2),
        group_quorums: [2, 2, 1],
        group_parents: [0, 0, 0],
      }),
    ).toEqual({ required: 3, total: 5 });
    // One group is enough, so the cheaper one counts.
    expect(
      groupedSignerSet({
        signers: signers(1, 1, 1, 2, 2),
        group_quorums: [1, 3, 2],
        group_parents: [0, 0, 0],
      }),
    ).toEqual({ required: 2, total: 5 });
    expect(
      groupedSignerSet({ signers: signers(1), group_quorums: [1, 2], group_parents: [0, 0] }),
    ).toBeUndefined();
    expect(groupedSignerSet({ threshold: 2 })).toBeUndefined();
  });
});

describe('readCall', () => {
  it('reads back what buildCall wrote', () => {
    const tx = buildCall(TARGET, 'upgrade', [HASH], PASS);
    const { contractId, fn: name, args } = readCall(tx.toXDR(), PASS);
    expect({ contractId, fn: name, args: args.map((a) => a.toXDR('base64')) }).toEqual({
      ...call,
      args: [HASH.toXDR('base64')],
    });
  });
});
