/**
 * Proves who can replace a contract's code, instead of guessing from storage names.
 *
 * Keyholder calls the contract's own upgrade function in a simulation (Soroban RPC
 * `simulateTransaction`, auth recording mode). Nothing is signed or submitted. The node
 * runs the real code on the real ledger state and returns:
 *   - which addresses the call asked to authorize it (`require_auth`),
 *   - an `executable_update` system event if the code was replaced in that run, and
 *   - the ledger entries the call would write.
 * A run that emits that event proves an immediate upgrade. A run that instead stores a time
 * in the future proves a scheduled one, and that time gives the waiting period; one that only
 * stores the new hash proves the first of two steps. The new Wasm hash passed in is the hash
 * that is already live, so even the simulated change is a no-op.
 *
 * Functions that take a caller address (`upgrade(new_wasm_hash, operator)`) record whatever
 * address is passed, so each role holder is tried and compared with an address that has no
 * role. A holder counts only if the no-role address is turned away.
 *
 * A contract that follows a CAP-85 owner stores no code, so there the owner's function that
 * rewrites the tag is simulated. It counts only if the run writes that very tag entry.
 *
 * When a contract has to sign, the same is done one step up: a function of that contract is
 * simulated, and it counts only if the inspected contract's code is replaced or scheduled.
 */
import {
  Account,
  Address,
  Contract,
  contract,
  hash,
  rpc as rpcApi,
  StrKey,
  type Transaction,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';
import { addressToString, leaves } from './scval.ts';
import { formatDelay } from './summary.ts';
import type { CodeFacts, Fn, UpgradePath } from './types.ts';

/** A caller with no role anywhere: 32 hashed bytes, so nobody holds a key for it. */
export const NO_ROLE_CALLER = StrKey.encodeEd25519PublicKey(
  Buffer.from(hash(Buffer.from('keyholder: a caller with no role'))),
);

/** First step of a two-step upgrade: records the new hash, does not replace the code yet. */
const PROPOSE =
  /^(propose|schedule|queue|commit|request|submit|announce)_?(upgrade|update|wasm|code)|^(upgrade|update)_(propose|schedule|queue|commit|request)/;

/** Limits that keep one read short. Whatever they leave out is named in the report. */
const MAX_PATHS = 3;
const MAX_CALLERS = 20;

/**
 * What one simulated call did. `delaySeconds`: the call stored a time this far in the future.
 * `storedCode`: the call stored the new code hash that it was given.
 * `newEntry`: the call created an entry in the contract's own storage.
 */
export type SimOutcome =
  | {
      ok: true;
      signers: string[];
      replacedCode: boolean;
      delaySeconds?: number;
      storedCode?: true;
      newEntry?: true;
    }
  | { ok: false; error: string };

/** Runs one unsigned call. `newCode` is the code hash among its arguments. */
export type Simulate = (tx: Transaction, newCode: string) => Promise<SimOutcome>;

/** A proof before the signers' own keys are looked up. */
export interface RawProof {
  fn: string;
  step: 'replace' | 'propose';
  status: 'proven' | 'anyone' | 'not_proven';
  signers: string[];
  exhaustive: boolean;
  rejectedCallers: string[];
  delaySeconds?: number;
  pending?: boolean;
  detail: string;
  txXdr?: string;
}

/**
 * Reads the signers, the `executable_update` event and any scheduled time out of a simulation response.
 * With `tag`, `contractId` is a CAP-85 owner and writing its entry for that tag counts as replacing the code.
 * With `target`, the call is on `contractId` but the code that has to change is the target's.
 * `newCode` is the hash that the call was given. With `entries`, new storage entries are looked for too.
 */
export function readOutcome(
  sim: rpcApi.Api.SimulateTransactionResponse,
  contractId: string,
  nowSeconds = Date.now() / 1000,
  {
    tag,
    target = contractId,
    newCode,
    entries,
  }: { tag?: string; target?: string; newCode?: string; entries?: true } = {},
): SimOutcome {
  if (rpcApi.Api.isSimulationError(sim)) return { ok: false, error: shortError(sim.error) };
  const signers = (sim.result?.auth ?? []).map((e) => credentialAddress(e.credentials));
  const replacedCode =
    tag === undefined
      ? sim.events.some((e) => isExecutableUpdate(e, target))
      : sim.transactionData.getReadWrite().some((k) => isTagEntry(k, contractId, tag));
  const out: SimOutcome = { ok: true, signers: [...new Set(signers)], replacedCode };
  const delay = scheduledDelay(sim.stateChanges ?? [], contractId, nowSeconds);
  if (delay !== undefined) out.delaySeconds = delay;
  if (newCode !== undefined && storesCode(sim.stateChanges ?? [], contractId, newCode)) out.storedCode = true;
  if (entries && sim.stateChanges?.some((c) => !c.before && storedValues(c.after, contractId).length))
    out.newEntry = true;
  return out;
}

/** Whether the call wrote this code hash into the contract's own storage, where it was not before. */
function storesCode(changes: rpcApi.Api.LedgerEntryChange[], contractId: string, codeHash: string): boolean {
  const copies = (entry: xdr.LedgerEntry | null) =>
    storedValues(entry, contractId).flatMap((v) => leaves(v).hashes.filter((h) => h === codeHash)).length;
  return changes.some((c) => copies(c.after) > copies(c.before));
}

function isTagEntry(key: xdr.LedgerKey, owner: string, tag: string): boolean {
  if (key.type !== 'contractData') return false;
  const { contract: holder, key: k } = key.contractData;
  return (
    addressToString(holder) === owner && k.type === 'scvExecutableTag' && k.executableTag.toString() === tag
  );
}

const TWO_YEARS = 2 * 365 * 86_400;

/** The nearest future time that the call newly wrote into the contract's own storage, as seconds from now. */
function scheduledDelay(
  changes: rpcApi.Api.LedgerEntryChange[],
  contractId: string,
  now: number,
): number | undefined {
  const delays: number[] = [];
  for (const c of changes) {
    const after = storedTimes(c.after, contractId);
    const before = new Set(storedTimes(c.before, contractId));
    for (const t of after) {
      const delay = Number(t) - now;
      if (!before.has(t) && delay > 30 && delay < TWO_YEARS) delays.push(delay);
    }
  }
  return delays.length ? roundDelay(Math.min(...delays)) : undefined;
}

function storedTimes(entry: xdr.LedgerEntry | null, contractId: string): bigint[] {
  return storedValues(entry, contractId).flatMap(u64s);
}

/** The values that a ledger entry holds for this contract: one, or everything in its instance storage. */
function storedValues(entry: xdr.LedgerEntry | null, contractId: string): xdr.ScVal[] {
  if (entry?.data.type !== 'contractData') return [];
  const { contract: owner, val } = entry.data.contractData;
  if (addressToString(owner) !== contractId) return [];
  return val.type === 'scvContractInstance' ? (val.instance.storage ?? []).map((e) => e.val) : [val];
}

function u64s(v: xdr.ScVal): bigint[] {
  switch (v.type) {
    case 'scvU64':
      return [v.u64];
    case 'scvTimepoint':
      return [v.timepoint];
    case 'scvVec':
      return (v.vec ?? []).flatMap(u64s);
    case 'scvMap':
      return (v.map ?? []).flatMap((e) => u64s(e.val));
    default:
      return [];
  }
}

/** The ledger's clock is a few seconds behind ours, so round: to 5 minutes above an hour, else to 30 seconds. */
function roundDelay(seconds: number): number {
  const unit = seconds >= 3_600 ? 300 : 30;
  return Math.round(seconds / unit) * unit;
}

function credentialAddress(c: xdr.SorobanCredentials): string {
  switch (c.type) {
    // Recorded as "source account" only when the address asked for is the transaction source.
    case 'sorobanCredentialsSourceAccount':
      return contract.NULL_ACCOUNT;
    case 'sorobanCredentialsAddress':
      return addressToString(c.address.address) ?? 'unknown';
    case 'sorobanCredentialsAddressV2':
      return addressToString(c.addressV2.address) ?? 'unknown';
    case 'sorobanCredentialsAddressWithDelegates':
      return addressToString(c.addressWithDelegates.addressCredentials.address) ?? 'unknown';
  }
}

function isExecutableUpdate(e: xdr.DiagnosticEvent, contractId: string): boolean {
  const { event } = e;
  if (!e.inSuccessfulContractCall || event.type.name !== 'system' || !event.contractId) return false;
  const topic = event.body.v0.topics[0];
  if (topic?.type !== 'scvSymbol' || topic.sym.toString() !== 'executable_update') return false;
  return JSON.stringify(event.contractId.toJSON()).includes(contractId);
}

/** `HostError: Error(Contract, #3)\n\nEvent log…` → `Error(Contract, #3)`. */
function shortError(error: string): string {
  return /Error\([^)]*\)/.exec(error)?.[0] ?? error.split('\n')[0]!.slice(0, 120);
}

/** Fills a function's arguments from its spec, or says which argument Keyholder cannot fill. Text arguments are filled only with a CAP-85 tag. */
export function buildArgs(
  fn: Fn,
  wasmHash: string,
  caller: string,
  { tag, target, known }: { tag?: string; target?: string; known?: ReadonlyMap<string, string> } = {},
): { args: xdr.ScVal[] } | { unsupported: string } {
  const args: xdr.ScVal[] = [];
  for (const i of fn.inputs) {
    if (i.type === 'address' && target !== undefined && !isCallerInput(fn, i.name)) {
      args.push(new Address(known?.get(i.name) ?? target).toScVal());
      continue;
    }
    if (i.type === 'bytes_n<32>') args.push(xdr.ScVal.scvBytes(Buffer.from(wasmHash, 'hex')));
    else if (i.type === 'address') args.push(new Address(caller).toScVal());
    else if (i.type === 'string' && tag !== undefined) args.push(xdr.ScVal.scvString(tag));
    else if (i.type === 'symbol' && tag !== undefined) args.push(xdr.ScVal.scvSymbol(tag));
    else if (i.type.startsWith('option<')) args.push(xdr.ScVal.scvVoid());
    else return { unsupported: `${i.name}: ${i.type}` };
  }
  return { args };
}

const CALLER_NAME = /caller|proposer|admin|operator|executor|sender|owner|signer|user|from|who/;

/** Whether an address input is who calls, when the function also needs to be told which contract to act on. */
function isCallerInput(fn: Fn, name: string): boolean {
  return fn.inputs.filter((i) => i.type === 'address').length > 1 && CALLER_NAME.test(name);
}

/** One unsigned contract call. It never expires, so the envelope can be simulated again later. */
export function buildCall(
  contractId: string,
  fn: string,
  args: xdr.ScVal[],
  networkPassphrase: string,
): Transaction {
  return new TransactionBuilder(new Account(contract.NULL_ACCOUNT, '0'), { fee: '100', networkPassphrase })
    .addOperation(new Contract(contractId).call(fn, ...args))
    .setTimeout(0)
    .build();
}

/** The call that `buildCall` wrapped into this envelope. */
export function readCall(txXdr: string, networkPassphrase: string) {
  const [op] = TransactionBuilder.fromXDR(txXdr, networkPassphrase).operations;
  if (op?.type !== 'invokeHostFunction' || op.func.type !== 'hostFunctionTypeInvokeContract')
    throw new Error('the envelope holds no contract call');
  const { contractAddress, functionName, args } = op.func.invokeContract;
  return { contractId: Address.fromScAddress(contractAddress).toString(), fn: functionName.toString(), args };
}

export interface ProveArgs {
  /** The contract whose function is called: the inspected one, or its CAP-85 owner. */
  contractId: string;
  /** Hash of the code that is live now. */
  wasmHash: string;
  code: CodeFacts;
  /** Role holders found in storage, strongest role first. Tried as callers. */
  callers: string[];
  passphrase: string;
  simulate: Simulate;
  /** Hash of the new code, when an upgrade is prepared. */
  prepared?: string | undefined;
  /** Set for a CAP-85 owner: the tag whose code the inspected contract runs. */
  tag?: string;
  /** Set when `contractId` is a contract that has to sign: the inspected contract whose code must change. */
  target?: string;
  /** With `target`: other addresses that belong to the call, by argument name. A pool may name a token by its asset. */
  known?: ReadonlyMap<string, string>;
  /** With `target`: the function that has to be called in the end. One that sounds like it is tried first. */
  leadsTo?: string;
}

/** Functions that could pass new code on to another contract. */
const PASSES_CODE = /upgrade|wasm|code|propose|schedule|queue|implementation/;

/** How many words two function names share, apart from words that say nothing about the subject. */
function sharedWords(a: string, b: string): number {
  const words = (s: string) => s.split('_').filter((w) => !/^(set|get|update|new)$/.test(w));
  return words(a).filter((w) => words(b).includes(w)).length;
}

/** Who can make the contract `a.contractId` change the code of `a.target`. Only real proofs are returned. */
export async function proveThrough(a: ProveArgs & { target: string }): Promise<RawProof[]> {
  const fns = a.code.functions
    .filter((f) => f.inputs.some((i) => i.type === 'bytes_n<32>'))
    .map((f) => ({ f, like: sharedWords(f.name, a.leadsTo ?? '') }))
    .filter(({ f, like }) => like > 0 || PASSES_CODE.test(f.name))
    .sort((x, y) => y.like - x.like)
    .slice(0, MAX_PATHS + 1)
    .map(({ f }) => f);
  const proofs = (await Promise.all(fns.map((f) => proveFunction(a, f, 'replace')))).flat();
  return proofs.filter((p) => p.status !== 'not_proven');
}

/** Who can change the code behind a CAP-85 tag. `a.contractId`, `a.code` and `a.callers` describe the owner. */
export async function proveFleet(a: ProveArgs & { tag: string }): Promise<RawProof[]> {
  const writers = a.code.functions.filter(
    (f) => f.reaches.includes('create_executable_tag') && f.inputs.some((i) => i.type === 'bytes_n<32>'),
  );
  const proofs = (
    await Promise.all(writers.slice(0, MAX_PATHS).map((f) => proveFunction(a, f, 'replace')))
  ).flat();
  // Other functions may touch tags too (deploying from one, for example). Keep them only if nothing was proven.
  const sure = proofs.filter((p) => p.status !== 'not_proven');
  return sure.length ? sure : proofs;
}

export async function proveUpgrades(a: ProveArgs): Promise<RawProof[]> {
  const direct = a.code.upgradePaths.filter((p) => p.via === 'direct');
  const all = (direct.length ? direct : a.code.upgradePaths).filter((p) => !p.fn.startsWith('__'));
  const paths = all.slice(0, MAX_PATHS);
  const left = all
    .slice(MAX_PATHS)
    .map((p) =>
      notProven(p.fn, 'replace', `Not simulated: Keyholder tries the first ${MAX_PATHS} upgrade functions.`),
    );
  let proofs = (await Promise.all(paths.map((p) => provePath(a, p)))).flat();
  if (proofs.length === 0) return proofs;

  // While an upgrade is prepared, a contract may accept that one new hash and refuse every other.
  const hash = a.prepared;
  if (hash && proofs.every((p) => p.status === 'not_proven')) {
    const again = (await Promise.all(paths.map((p) => provePath({ ...a, wasmHash: hash }, p)))).flat();
    if (again.some((p) => p.status !== 'not_proven')) {
      for (const p of again.filter((x) => x.status !== 'not_proven')) {
        p.pending = true;
        p.detail += ` The call used the new code hash that is already prepared on the ledger, ${hash.slice(0, 8)}…, because the contract refuses every other one until then.`;
      }
      proofs = again;
    }
  }

  // The last step of a two-step upgrade takes no new code. It fails while nothing is pending, and
  // succeeds when an upgrade is already prepared. Either way the first step shows the general rule.
  const taking = a.code.functions.filter((f) => f.inputs.some((i) => i.type === 'bytes_n<32>'));
  const takesCode = (name: string) => taking.some((f) => f.name === name);
  const propose =
    taking.find((f) => PROPOSE.test(f.name)) ??
    // Some contracts call the first step just `upgrade`: it stores the hash, and another call applies it.
    taking.find((f) => /upgrade/.test(f.name) && !paths.some((p) => p.fn === f.name));
  if (!propose || proofs.some((p) => p.status !== 'not_proven' && takesCode(p.fn)))
    return [...proofs, ...left];
  const started = await proveFunction(a, propose, 'propose');
  for (const p of proofs) {
    if (p.status === 'not_proven' || p.step !== 'replace') continue;
    p.pending = true;
    p.detail +=
      ' It takes no new code, so an upgrade is already prepared on the ledger and this call finishes it.';
  }
  if (started.some((p) => p.status === 'proven')) {
    for (const p of proofs.filter((x) => x.status === 'not_proven'))
      p.detail += ` This is expected while no upgrade is pending; ${propose.name}() starts one.`;
  }
  return [...proofs, ...left, ...started];
}

async function provePath(a: ProveArgs, path: UpgradePath): Promise<RawProof[]> {
  const fn = a.code.functions.find((f) => f.name === path.fn);
  if (!fn)
    return [
      notProven(
        path.fn,
        'replace',
        'The function is exported but missing from the contract spec, so its arguments are unknown.',
      ),
    ];
  return proveFunction(a, fn, 'replace');
}

async function proveFunction(a: ProveArgs, fn: Fn, step: RawProof['step']): Promise<RawProof[]> {
  const takesCaller = fn.inputs.some(
    (i) => i.type === 'address' && (a.target === undefined || isCallerInput(fn, i.name)),
  );
  const run = async (caller: string) => {
    const built = buildArgs(fn, a.wasmHash, caller, {
      ...(a.tag !== undefined ? { tag: a.tag } : {}),
      ...(a.target !== undefined ? { target: a.target } : {}),
      ...(a.known ? { known: a.known } : {}),
    });
    if ('unsupported' in built) return built;
    const tx = buildCall(a.contractId, fn.name, built.args, a.passphrase);
    return { caller, outcome: await a.simulate(tx, a.wasmHash), txXdr: tx.toXDR() };
  };

  // The no-role caller and the role holders are independent runs, so they go out together.
  const holders = takesCaller ? [...new Set(a.callers)] : [];
  const callers = holders.slice(0, MAX_CALLERS);
  const untried = holders.length - callers.length;
  const leftOut = untried ? ` ${untried} more role holder(s) were not tried.` : '';
  const [control, ...tried] = await Promise.all([run(NO_ROLE_CALLER), ...callers.map(run)]);
  if ('unsupported' in control)
    return [
      notProven(
        fn.name,
        step,
        `Keyholder cannot fill the argument ${control.unsupported}, so it did not simulate this call.`,
      ),
    ];
  /** The call did its job: it replaced the code, or it started an upgrade by storing its time or its code. */
  const done = (o: SimOutcome): o is Extract<SimOutcome, { ok: true }> =>
    o.ok && (o.replacedCode || o.delaySeconds !== undefined || (step === 'propose' && o.storedCode === true));
  const effect = (o: Extract<SimOutcome, { ok: true }>) => {
    const did: RawProof['step'] = o.replacedCode ? 'replace' : 'propose';
    const delay = !o.replacedCode && o.delaySeconds !== undefined ? { delaySeconds: o.delaySeconds } : {};
    const what = o.replacedCode
      ? a.tag === undefined
        ? `the node replaced the ${a.target === undefined ? '' : 'inspected contract’s '}code in that same call`
        : `the call rewrote tag "${a.tag}", which every contract on it runs from`
      : `the contract accepted the new code hash without replacing the code yet${'delaySeconds' in delay ? `, and stored a time about ${formatDelay(delay.delaySeconds!)} ahead` : ''}`;
    return { step: did, delay, what };
  };

  // The call went through for an address with no role (or the function takes no caller at all).
  if (done(control.outcome)) {
    const signers = control.outcome.signers.filter((s) => s !== NO_ROLE_CALLER);
    const { step: did, delay, what } = effect(control.outcome);
    const base = {
      fn: fn.name,
      step: did,
      ...delay,
      exhaustive: true,
      rejectedCallers: [],
      txXdr: control.txXdr,
    };
    if (signers.length === 0) {
      if (did === 'propose')
        return [
          notProven(
            fn.name,
            did,
            `The simulated ${fn.name}() call went through without asking anyone to sign.`,
            control.txXdr,
          ),
        ];
      return [
        {
          ...base,
          status: 'anyone',
          signers: [],
          detail: `Simulated ${fn.name}() from an address with no role: ${what} and no role holder had to sign.`,
        },
      ];
    }
    return [
      {
        ...base,
        status: 'proven',
        signers,
        detail: `Simulated ${fn.name}() on the ${a.target !== undefined ? 'contract that has to sign' : a.tag === undefined ? 'live contract' : 'fleet owner'}: ${what}. It asked for ${signers.length === 1 ? 'one signature' : `${signers.length} signatures together`}, and the contract picks the signer itself, so no other address can stand in.`,
      },
    ];
  }
  if (!takesCaller) return [notProven(fn.name, step, failure(fn.name, control.outcome), control.txXdr)];

  const runs = tried.flatMap((r) => ('unsupported' in r ? [] : [r]));
  const accepted = runs.filter((r) => done(r.outcome));
  const rejectedCallers = runs.filter((r) => !r.outcome.ok).map((r) => r.caller);
  if (!accepted.length) {
    const why = runs.length
      ? `none of the ${runs.length} role holder(s) in storage got through either`
      : 'no role holder was found in storage to try';
    return [
      {
        ...notProven(
          fn.name,
          step,
          `${failure(fn.name, control.outcome)} That was an address with no role; ${why}.${leftOut}`,
          control.txXdr,
        ),
        rejectedCallers,
      },
    ];
  }
  return accepted.flatMap((r) => {
    if (!r.outcome.ok) return [];
    const { signers } = r.outcome;
    const { step: did, delay, what } = effect(r.outcome);
    const base = { fn: fn.name, step: did, ...delay, signers, rejectedCallers, txXdr: r.txXdr };
    // The contract compares the caller with its admin but never asks that admin to sign.
    if (!signers.length && did === 'propose') {
      return notProven(
        fn.name,
        did,
        `The simulated ${fn.name}() call went through without asking its caller to sign.`,
        r.txXdr,
      );
    }
    if (!signers.length) {
      return {
        ...base,
        status: 'anyone' as const,
        exhaustive: true,
        detail: `Simulated ${fn.name}() with the role holder’s address as caller: ${what}, but the holder was not asked to sign, so anyone can pass that address.`,
      };
    }
    return {
      ...base,
      status: 'proven' as const,
      exhaustive: false,
      detail: `Simulated ${fn.name}() with this caller: ${what}. It asked for this caller’s signature, and the same call from an address with no role was rejected. The contract may also accept callers that Keyholder did not find in storage.${leftOut}`,
    };
  });
}

function failure(fn: string, o: SimOutcome): string {
  return o.ok
    ? `The simulated ${fn}() call ran, but it did not replace the code or store a new one.`
    : `The simulated ${fn}() call was rejected: ${o.error}.`;
}

function notProven(fn: string, step: RawProof['step'], detail: string, txXdr?: string): RawProof {
  const p: RawProof = {
    fn,
    step,
    status: 'not_proven',
    signers: [],
    exhaustive: false,
    rejectedCallers: [],
    detail,
  };
  if (txXdr) p.txXdr = txXdr;
  return p;
}
