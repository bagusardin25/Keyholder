/** Follows a contract that has to sign to whoever runs it. */
import { readCode } from './code-cache.ts';
import type { InstanceRead } from './ledger.ts';
import { readInstance, simulateRead } from './ledger.ts';
import type { FallbackRpc } from './network.ts';
import { type AddressRef, addressesFromStorage, findPersistentPowers } from './powers.ts';
import { proveThrough, readCall, readOutcome } from './proof.ts';
import { type Call, proveRelay, type RelayProof } from './relay.ts';
import { reportedRoleMembers, reportedSignerSet, type SignerSet, storedSignerSet } from './signer-set.ts';
import { approvalFunction, describeControl, describeSigners, formatDelay } from './summary.ts';
import type { CodeFacts, Control, Controller, ProofSigner } from './types.ts';

/** Contracts that sign for contracts that sign for contracts: three steps cover what exists today. */
const MAX_STEPS = 3;

export interface FollowArgs {
  rpc: FallbackRpc;
  /** The inspected contract, the code it runs now and what it stores. */
  target: string;
  wasmHash: string;
  storage: InstanceRead['storage'];
  /** The contract that has to sign for it, and the simulated call it has to sign, as an envelope. */
  signer: string;
  txXdr: string | undefined;
  resolve: (addresses: string[]) => Promise<Map<string, Control>>;
  /** Called when a step could not be read. The steps before it stay. */
  onGap: (e: unknown) => void;
}

/** What one step needs to know about the steps before it. */
interface Trail {
  /** The call that this contract has to make or sign. */
  call: Call | undefined;
  /** Addresses that belong to that call, by argument name. */
  known: Map<string, string>;
  seen: ReadonlySet<string>;
}

export async function followControllers(a: FollowArgs): Promise<Controller[]> {
  const chain: Controller[] = [];
  const seen = new Set([a.target]);
  const { passphrase } = a.rpc.config;
  let call = a.txXdr ? readCall(a.txXdr, passphrase) : undefined;
  const known = namedAddresses(addressesFromStorage(a.storage, 'instance').references);
  let next: string | undefined = a.signer;
  while (next && !seen.has(next) && chain.length < MAX_STEPS) {
    seen.add(next);
    let step: Controller;
    try {
      step = await readController(a, next, { call, known, seen });
    } catch (e) {
      a.onGap(e);
      break;
    }
    chain.push(step);
    // Only a single contract behind the contract can be followed without branching.
    const contracts = step.signers.filter((s) => s.control.type === 'contract');
    next = step.signers.length === 1 ? contracts[0]?.address : undefined;
    call = step.txXdr ? readCall(step.txXdr, passphrase) : undefined;
  }
  return chain;
}

/** `State.underlying_asset` → the address under `underlying_asset` and under `asset`. The first one keeps a name. */
function namedAddresses(refs: AddressRef[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const { foundAt, address } of refs) {
    const name = foundAt.split('.').at(-1)!.toLowerCase();
    for (const n of [name, name.split('_').at(-1)!]) if (!out.has(n)) out.set(n, address);
  }
  return out;
}

async function readController(
  { rpc, target, wasmHash, resolve }: FollowArgs,
  id: string,
  { call, known, seen }: Trail,
): Promise<Controller> {
  const none = (detail: string): Controller => ({
    contractId: id,
    basis: 'none',
    by: 'unknown',
    signers: [],
    detail,
  });
  const inst = await readInstance(rpc, id);
  if (inst.executable.kind !== 'wasm')
    return none('This contract does not store code of its own, so Keyholder did not read who runs it.');
  const { metaRaw, ...code } = await readCode(rpc, inst.executable.wasmHash);
  const persistent = await findPersistentPowers(rpc, id, metaRaw.unions);
  const stored = addressesFromStorage(inst.storage, 'instance');
  const roles = [...stored.powers, ...persistent.powers].filter((p) => !seen.has(p.address)); // contracts already passed are what this one controls
  // An address needs no role name to be tried: the simulation shows whether the contract takes it.
  const others = stored.references.map((r) => r.address).filter((x) => !seen.has(x));
  const { passphrase } = rpc.config;

  const byRole = [...new Set(roles.map((r) => r.address))];
  const proofs = await firstAnswer([byRole, others], (callers) =>
    proveThrough({
      contractId: id,
      target,
      wasmHash,
      code,
      callers,
      passphrase,
      known,
      ...(call ? { leadsTo: call.fn } : {}),
      simulate: async (tx) =>
        readOutcome(await rpc.call((s) => s.simulateTransaction(tx)), id, undefined, { target }),
    }),
  );
  const proof = proofs.find((p) => p.status === 'anyone') ?? proofs[0];
  if (proof) {
    const signers = await withControls(proof.signers, resolve);
    const step: Controller = {
      contractId: id,
      basis: 'simulation',
      by: proof.status === 'anyone' ? 'anyone' : describeSigners(signers),
      signers,
      fn: proof.fn,
      detail: proof.detail,
    };
    if (proof.delaySeconds !== undefined) step.delaySeconds = proof.delaySeconds;
    if (proof.txXdr) step.txXdr = proof.txXdr;
    return step;
  }

  const set = storedSignerSet(inst.storage) ?? (await reportedSignerSet(rpc, id, code));
  if (call) {
    const delay = await readDelay(rpc, id, code);
    const relays = await firstAnswer(
      [[...(set?.members ?? []), ...byRole], () => reportedRoleMembers(rpc, id, code), others],
      (callers) =>
        proveRelay({
          contractId: id,
          functions: code.functions,
          structs: metaRaw.structs,
          unions: metaRaw.unions,
          names: [...stored.powers, ...stored.references]
            .filter((r) => r.address === call.contractId)
            .map((r) => r.foundAt),
          call,
          callers: callers.filter((x) => x !== id),
          delay,
          passphrase,
          simulate: async (tx) =>
            readOutcome(await rpc.call((s) => s.simulateTransaction(tx)), id, undefined, {
              target,
              newCode: wasmHash,
              entries: true,
            }),
        }),
    );
    const step = await fromRelays(relays, { id, set, code, call, resolve });
    if (step) return step;
  }
  if (set) {
    const signers = await withControls(set.members, resolve);
    return {
      contractId: id,
      basis: 'getters',
      by: describeSet(set, signers),
      signers,
      detail: `${reports(set)}${set.members.length ? '' : ' Its signers are keys inside the contract, not Stellar accounts.'}`,
    };
  }

  // Prefer keys that say admin or owner. A key such as `Controller` may name something this contract manages.
  const named = roles.filter(
    (r) => /admin|owner/i.test(r.foundAt) && (r.role === 'admin' || r.role === 'owner'),
  );
  const holders = named.length ? named : roles.filter((r) => r.role === 'admin' || r.role === 'owner');
  if (!holders.length)
    return none(
      'Keyholder found no function it can simulate, no signer list and no role holder in this contract’s storage.',
    );
  const signers = await withControls([...new Set(holders.map((h) => h.address))], resolve);
  return {
    contractId: id,
    basis: 'storage',
    by: [...new Set(signers.map((s) => describeControl(s.control)))].join(' or '),
    signers,
    detail: `Read from role names in its storage (${[...new Set(holders.map((h) => h.foundAt))].join(', ')}). No simulation proved that this role can upgrade the inspected contract.`,
  };
}

/** Tries the likeliest callers first, and the next group only when nothing was proven. Every caller costs a request. */
async function firstAnswer<T>(
  groups: (string[] | (() => Promise<string[]>))[],
  prove: (callers: string[]) => Promise<T[]>,
): Promise<T[]> {
  for (const [i, group] of groups.entries()) {
    const callers = typeof group === 'function' ? await group() : group;
    // The first run also covers functions that pick their signer themselves, so it needs no caller.
    const found = callers.length || i === 0 ? await prove(callers) : [];
    if (found.length) return found;
  }
  return [];
}

/** A step for a contract that passes calls on, such as a multisig or a timelock. */
async function fromRelays(
  relays: RelayProof[],
  {
    id,
    set,
    code,
    call,
    resolve,
  }: {
    id: string;
    set: SignerSet | undefined;
    code: CodeFacts;
    call: Call;
    resolve: FollowArgs['resolve'];
  },
): Promise<Controller | undefined> {
  // The shortest way counts: a call that runs now comes before one that has to wait.
  const relay = relays.find((r) => r.runs === 'now') ?? relays[0];
  if (!relay) return undefined;
  const queue = relays.find((r) => r.delaySeconds !== undefined);
  const signers = await withControls(relay.callers, resolve);
  const each = [...new Set(signers.map((s) => describeControl(s.control)))].join(' or ');
  const turnedAway = 'the same call from an address with no role was rejected';
  const base = { contractId: id, signers, fn: relay.fn, txXdr: relay.txXdr };
  const passes = `Simulated ${relay.fn}() with the call ${call.fn}() that has to be signed for`;

  if (relay.runs === 'later' && set?.members.length && relay.callers.every((c) => set.members.includes(c))) {
    return {
      ...base,
      basis: 'getters',
      by: describeSet(set, await withControls(set.members, resolve)),
      detail: `${passes}: the contract took it from ${relay.callers.length} of its ${set.total} signers, asked for that signer’s signature and stored it, and ${turnedAway}. ${reports(set)} The simulation cannot show that count, because it needs more than one transaction.`,
    };
  }
  if (relay.runs === 'now') {
    const waits =
      queue?.delaySeconds === undefined
        ? ''
        : ` ${queue.fn}(), the other way, stored a time about ${formatDelay(queue.delaySeconds)} ahead.`;
    return {
      ...base,
      basis: 'simulation',
      by: each,
      ...(queue ? { skipsDelay: true as const } : {}),
      detail: `${passes}: the node replaced the inspected contract’s code in that same call. It asked for this caller’s signature, and ${turnedAway}.${waits}`,
    };
  }
  const more = relay.delaySeconds === undefined && approvalFunction(code);
  return {
    ...base,
    basis: 'simulation',
    by: more ? `${each} to start, more may have to approve` : each,
    ...(relay.delaySeconds !== undefined ? { delaySeconds: relay.delaySeconds } : {}),
    detail: `${passes}: the contract stored it${relay.delaySeconds === undefined ? '' : ` with a time about ${formatDelay(relay.delaySeconds)} ahead`}. It asked for this caller’s signature, and ${turnedAway}. Running it is a later call, which Keyholder does not simulate.`,
  };
}

/** `3 of 5 keys` when every signer is an account with one key, else `3 of 5 signers`. */
function describeSet(set: SignerSet, signers: ProofSigner[]): string {
  const keys = signers.length === set.total && signers.every((s) => describeControl(s.control) === '1 key');
  return `${set.grouped ? 'at least ' : ''}${set.required} of ${set.total} ${keys ? 'keys' : 'signers'}`;
}

const reports = (set: SignerSet) =>
  `The contract itself says that ${set.grouped ? 'at least ' : ''}${set.required} of its ${set.total} signers have to agree (${set.from}).`;

/** The shortest delay that the contract accepts, in the unit it counts in. */
async function readDelay(rpc: FallbackRpc, id: string, code: CodeFacts): Promise<number | undefined> {
  const fn = code.functions.find((f) => /^(get_)?min_delay$/.test(f.name) && f.inputs.length === 0);
  const delay = fn && (await simulateRead(rpc, id, fn.name));
  return delay === undefined ? undefined : Number(delay);
}

async function withControls(addresses: string[], resolve: FollowArgs['resolve']): Promise<ProofSigner[]> {
  const controls = await resolve(addresses);
  return addresses.map((address) => ({
    address,
    control: controls.get(address) ?? { type: 'unknown', reason: 'not resolved' },
  }));
}
