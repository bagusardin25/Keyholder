/** Follows a contract that has to sign to whoever runs it. */
import { readCode } from './code-cache.ts';
import { readInstance, simulateRead } from './ledger.ts';
import type { FallbackRpc } from './network.ts';
import { addressesFromStorage, findPersistentPowers } from './powers.ts';
import { proveThrough, readOutcome } from './proof.ts';
import { describeControl, describeSigners } from './summary.ts';
import type { CodeFacts, Control, Controller, ProofSigner } from './types.ts';

/** Contracts that sign for contracts that sign for contracts: three steps cover what exists today. */
const MAX_STEPS = 3;
const MAX_CALLERS = 6;

export interface FollowArgs {
  rpc: FallbackRpc;
  /** The inspected contract and the code it runs now. */
  target: string;
  wasmHash: string;
  /** The contract that has to sign for it. */
  signer: string;
  resolve: (addresses: string[]) => Promise<Map<string, Control>>;
}

export async function followControllers({
  rpc,
  target,
  wasmHash,
  signer,
  resolve,
}: FollowArgs): Promise<Controller[]> {
  const chain: Controller[] = [];
  const seen = new Set([target]);
  let next: string | undefined = signer;
  while (next && !seen.has(next) && chain.length < MAX_STEPS) {
    seen.add(next);
    const step: Controller = await readController(rpc, next, target, wasmHash, resolve, seen);
    chain.push(step);
    // Only a single contract behind the contract can be followed without branching.
    const contracts = step.signers.filter((s) => s.control.type === 'contract');
    next = step.signers.length === 1 ? contracts[0]?.address : undefined;
  }
  return chain;
}

async function readController(
  rpc: FallbackRpc,
  id: string,
  target: string,
  wasmHash: string,
  resolve: FollowArgs['resolve'],
  seen: ReadonlySet<string>,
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
  const roles = [...addressesFromStorage(inst.storage, 'instance').powers, ...persistent.powers].filter(
    (p) => !seen.has(p.address),
  ); // contracts already passed are what this one controls

  const proofs = await proveThrough({
    contractId: id,
    target,
    wasmHash,
    code,
    callers: [...new Set(roles.map((r) => r.address))].slice(0, MAX_CALLERS),
    passphrase: rpc.config.passphrase,
    simulate: async (tx) =>
      readOutcome(await rpc.call((s) => s.simulateTransaction(tx)), id, undefined, { target }),
  });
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

  const set = await readSignerSet(rpc, id, code);
  if (set) {
    return {
      contractId: id,
      basis: 'getters',
      by: `${set.required} of ${set.total} signers`,
      signers: [],
      detail: `The contract’s own ${set.from} report ${set.required} required signatures and ${set.total} signers. Its signers are keys inside the contract, not Stellar accounts.`,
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

async function withControls(addresses: string[], resolve: FollowArgs['resolve']): Promise<ProofSigner[]> {
  const controls = await resolve(addresses);
  return addresses.map((address) => ({
    address,
    control: controls.get(address) ?? { type: 'unknown', reason: 'not resolved' },
  }));
}

/** Reads m-of-n from a contract that reports it, such as a custom account with threshold() and total_signers(). */
async function readSignerSet(
  rpc: FallbackRpc,
  id: string,
  code: CodeFacts,
): Promise<{ required: number; total: number; from: string } | undefined> {
  const getter = (names: string[]) =>
    names.find((n) => code.functions.some((f) => f.name === n && f.inputs.length === 0));
  const threshold = getter(['threshold', 'get_threshold']);
  const signers = getter(['total_signers', 'get_signers', 'signers', 'get_owners', 'owners']);
  if (!threshold || !signers) return undefined;
  const [required, list] = await Promise.all(
    [threshold, signers].map((n) => simulateRead(rpc, id, n).catch(() => undefined)),
  );
  const total = Array.isArray(list) ? list.length : Number(list);
  const need = Number(required);
  if (!Number.isInteger(need) || !Number.isInteger(total) || need < 1 || total < need) return undefined;
  return { required: need, total, from: `${threshold}() and ${signers}()` };
}
