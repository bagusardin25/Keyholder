/**
 * Proves who can make a contract pass a call on.
 *
 * A multisig or a timelock has no function named after an upgrade. It has one that takes any call:
 * a contract, a function name and its arguments. Keyholder wraps the exact call that has to be
 * signed for into such a function and simulates it from each known signer and from an address with
 * no role. When the contract takes the call from a signer and turns the other address away, that
 * signer can run the call, or start it.
 *
 * Some contracts take a fixed list of operations instead, such as `UpgradePool(hash)`. Then the
 * operation has to be named after the call, or after the call and the contract it goes to.
 */
import { Address, xdr } from '@stellar/stellar-sdk';
import type { SpecStruct, SpecUnion } from './contract-meta.ts';
import { buildCall, NO_ROLE_CALLER, type readCall, type SimOutcome } from './proof.ts';
import type { Fn } from './types.ts';

/** A call on a contract, with its arguments filled in. */
export type Call = ReturnType<typeof readCall>;

export interface RelayProof {
  fn: string;
  /** `now`: the code of the inspected contract was replaced in that run. `later`: the call was only stored. */
  runs: 'now' | 'later';
  /** Who can do it. Each one is enough. */
  callers: string[];
  rejected: number;
  delaySeconds?: number;
  txXdr: string;
}

const MAX_FUNCTIONS = 3;
const MAX_CALLERS = 20;
const ZERO_HASH = xdr.ScVal.scvBytes(Buffer.alloc(32));

export interface RelayArgs {
  contractId: string;
  functions: Fn[];
  structs: SpecStruct[];
  unions: SpecUnion[];
  call: Call;
  /** What this contract calls the contract that the call goes to, such as its storage key for it. */
  names: string[];
  callers: string[];
  /** The contract's own delay, in the unit it is stored in. */
  delay?: number | undefined;
  passphrase: string;
  simulate: (tx: ReturnType<typeof buildCall>) => Promise<SimOutcome>;
}

export async function proveRelay(a: RelayArgs): Promise<RelayProof[]> {
  const relays = a.functions
    .filter(
      (f) => wrapCall(f, a, NO_ROLE_CALLER) && f.inputs.some((i) => i.type === 'address' && isCaller(i.name)),
    )
    .slice(0, MAX_FUNCTIONS);
  const callers = [...new Set(a.callers)].slice(0, MAX_CALLERS);
  if (!callers.length) return [];
  const run = async (f: Fn, caller: string) => {
    const tx = buildCall(a.contractId, f.name, wrapCall(f, a, caller)!, a.passphrase);
    return { caller, outcome: await a.simulate(tx), txXdr: tx.toXDR() };
  };
  const proofs = relays.map(async (f): Promise<RelayProof[]> => {
    const [control, ...runs] = await Promise.all([NO_ROLE_CALLER, ...callers].map((c) => run(f, c)));
    // A contract that lets anyone store a call says nothing about who can run it.
    if (control!.outcome.ok) return [];
    const taken = runs.filter(({ caller, outcome: o }) => o.ok && did(o) && o.signers.includes(caller));
    const first = taken[0];
    if (!first?.outcome.ok) return [];
    const { replacedCode, delaySeconds } = first.outcome;
    return [
      {
        fn: f.name,
        runs: replacedCode ? 'now' : 'later',
        callers: taken.map((r) => r.caller),
        rejected: runs.filter((r) => !r.outcome.ok).length + 1,
        ...(!replacedCode && delaySeconds !== undefined ? { delaySeconds } : {}),
        txXdr: first.txXdr,
      },
    ];
  });
  return (await Promise.all(proofs)).flat();
}

const did = (o: Extract<SimOutcome, { ok: true }>) =>
  o.replacedCode || o.storedCode === true || o.newEntry === true || o.delaySeconds !== undefined;

const isCaller = (name: string) => !/^(target|to|contract|address|callee|dest\w*)$/.test(name);

/** `upgrade_position_nft` → `UpgradePositionNft` */
const pascal = (s: string) =>
  s
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

/** Fills the arguments of `fn` so that it carries `call`, or nothing when it is not made for that. */
export function wrapCall(
  fn: Fn,
  { structs, unions, call, names, delay }: Pick<RelayArgs, 'structs' | 'unions' | 'call' | 'names' | 'delay'>,
  caller: string,
): xdr.ScVal[] | undefined {
  /** The parts of the call that were placed. All three are needed. */
  const placed = new Set<'contract' | 'fn' | 'args'>();
  const fill = (name: string, type: string): xdr.ScVal | undefined => {
    const item = /^vec<(.+)>$/.exec(type)?.[1];
    const struct = structs.find((s) => s.name === type);
    if (type === 'address' && !isCaller(name)) {
      placed.add('contract');
      return new Address(call.contractId).toScVal();
    }
    if (type === 'address') return new Address(caller).toScVal();
    if (type === 'symbol' && /^(function|fn|func|method)(_name)?$/.test(name)) {
      placed.add('fn');
      return xdr.ScVal.scvSymbol(call.fn);
    }
    if (/^args?(_xdr)?$|^arguments$/.test(name) && (type === 'vec<val>' || type === 'bytes')) {
      placed.add('args');
      const args = xdr.ScVal.scvVec(call.args);
      return type === 'bytes' ? xdr.ScVal.scvBytes(args.toXDR()) : args;
    }
    if (type === 'bytes_n<32>' && /predecessor|salt/.test(name)) return ZERO_HASH;
    if (/delay/.test(name) && type === 'u64') return xdr.ScVal.scvU64(BigInt(delay ?? 0));
    if (/delay/.test(name) && type === 'u32') return xdr.ScVal.scvU32(delay ?? 0);
    if (type.startsWith('option<')) return xdr.ScVal.scvVoid();
    if (struct) return fillStruct(struct);
    const union = unions.find((u) => u.name === type);
    if (union) return fillOperation(union);
    if (item) {
      const inner = structs.find((s) => s.name === item);
      const before = placed.size;
      const value = inner && fillStruct(inner);
      // A list that does not carry the call, such as extra authorizations, stays empty.
      return xdr.ScVal.scvVec(value && placed.size > before ? [value] : []);
    }
    return undefined;
  };
  const fillStruct = (s: SpecStruct): xdr.ScVal | undefined => {
    const entries: xdr.ScMapEntry[] = [];
    for (const f of [...s.fields].sort((x, y) => (x.name < y.name ? -1 : 1))) {
      const val = fill(f.name, f.type);
      if (!val) return undefined;
      entries.push(new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(f.name), val }));
    }
    return xdr.ScVal.scvMap(entries);
  };
  const fillOperation = (u: SpecUnion): xdr.ScVal | undefined => {
    const operation = pascal(call.fn);
    const wanted = [operation, ...names.map((n) => operation + pascal(n))];
    const match = u.tupleCases.find((c) => wanted.includes(c.name));
    const fits =
      match?.types.join() === 'bytes_n<32>' && call.args.length === 1 && call.args[0]!.type === 'scvBytes';
    if (!match || !fits) return undefined;
    for (const part of ['contract', 'fn', 'args'] as const) placed.add(part);
    return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(match.name), ...call.args]);
  };
  const args: xdr.ScVal[] = [];
  for (const i of fn.inputs) {
    const value = fill(i.name, i.type);
    if (!value) return undefined;
    args.push(value);
  }
  return placed.size === 3 ? args : undefined;
}
