/** Finds the addresses that hold power over a contract and works out who controls each one. */
import { xdr } from '@stellar/stellar-sdk';
import { readCode } from './code-cache.ts';
import type { SpecUnion } from './contract-meta.ts';
import { resolveAccountControl } from './control.ts';
import { probePersistent, readInstance } from './ledger.ts';
import { explorerUrl, type FallbackRpc, horizonAccountUrl } from './network.ts';
import { findAddresses, renderScVal } from './scval.ts';
import type { Control, Evidence, Executable, Power, PreparedUpgrade, Role } from './types.ts';

/** Ledger close time on mainnet and testnet, used to turn ledger counts into time. */
export const SECONDS_PER_LEDGER = 5;

/** First match wins. Keys are matched case-insensitively against the rendered storage key. */
const ROLE_PATTERNS: { re: RegExp; role: Role }[] = [
  { re: /owner/i, role: 'owner' },
  { re: /guardian|pause|emergency|sentinel/i, role: 'guardian' },
  { re: /minter/i, role: 'minter' },
  {
    re: /admin|governor|governance|^gov|authority|council|controller|manager|upgrader|setter/i,
    role: 'admin',
  },
  { re: /operator|keeper|executor|relayer/i, role: 'operator' },
];

/** `PendingAdmin`, `proposed_owner`: someone who was offered a role. It is not theirs until they accept it. */
const OFFERED =
  /(pending|proposed|nominated|next|future|new)_?(admin|owner|govern|guardian|manager|controller|authority|operator)/i;

export function roleForKey(key: string): Role | undefined {
  if (OFFERED.test(key)) return undefined;
  return ROLE_PATTERNS.find((p) => p.re.test(key))?.role;
}

export interface AddressRef {
  address: string;
  foundAt: string;
  storage: Power['storage'];
}

/** Splits addresses found in storage into powers (role-like keys) and plain references. */
export function addressesFromStorage(
  entries: { key: xdr.ScVal; val: xdr.ScVal }[],
  storage: 'instance' | 'persistent',
): { powers: (AddressRef & { role: Role })[]; references: AddressRef[] } {
  const powers: (AddressRef & { role: Role })[] = [];
  const references: AddressRef[] = [];
  for (const e of entries) {
    const keyText = renderScVal(e.key);
    for (const hit of findAddresses(e.val)) {
      const foundAt = hit.path.length ? `${keyText}.${hit.path.join('.')}` : keyText;
      const role = roleForKey(keyText) ?? roleForKey(hit.path.at(-1) ?? '');
      if (role) powers.push({ address: hit.address, foundAt, storage, role });
      else references.push({ address: hit.address, foundAt, storage });
    }
  }
  return { powers, references };
}

/**
 * Keys under which a contract keeps its own next code: `PendingUpgrade`, `FutureWASM`, `new_wasm_hash`.
 * Anchored on purpose: `TokenFutureWASM` is the next code of another contract.
 */
const PREPARED =
  /^(pending|proposed|scheduled|queued|next|new|future)_?(contract_?)?(upgrade|wasm|code|hash|executable)|^upgrade_?(pending|proposal|hash)/i;

/** New code that waits in instance storage to be applied, with the time it has to wait for, if one is stored. */
export function preparedUpgrade(
  entries: { key: xdr.ScVal; val: xdr.ScVal }[],
  liveHash: string,
  now = Date.now() / 1000,
): PreparedUpgrade | undefined {
  for (const { key, val } of entries) {
    if (!PREPARED.test(renderScVal(key))) continue;
    const { hashes, numbers } = leaves(val);
    const wasmHash = hashes.find((h) => h !== liveHash);
    if (!wasmHash) continue;
    const notBefore = numbers.filter((n) => n > now && n < now + YEAR).sort((a, b) => a - b)[0];
    return { wasmHash, ...(notBefore !== undefined ? { notBefore } : {}) };
  }
  return undefined;
}

const YEAR = 365 * 24 * 60 * 60;

/** Every 32-byte value and every whole number inside a stored value. */
function leaves(v: xdr.ScVal): { hashes: string[]; numbers: number[] } {
  if (v.type === 'scvBytes') {
    const bytes = Buffer.from(v.bytes.value);
    return { hashes: bytes.length === 32 ? [bytes.toString('hex')] : [], numbers: [] };
  }
  if (v.type === 'scvU64') return { hashes: [], numbers: [Number(v.u64)] };
  const inner =
    v.type === 'scvVec' ? (v.vec ?? []) : v.type === 'scvMap' ? (v.map ?? []).map((e) => e.val) : [];
  const found = inner.map(leaves);
  return { hashes: found.flatMap((f) => f.hashes), numbers: found.flatMap((f) => f.numbers) };
}

/**
 * Candidate persistent keys built from the contract's own spec: every payload-free case of
 * a spec union whose name looks like a role (e.g. `DataKey::Admin` → `vec[symbol("Admin")]`),
 * plus the same names as bare symbols.
 */
export function roleKeysFromSpec(unions: SpecUnion[]): xdr.ScVal[] {
  const names = new Set<string>(['Admin', 'Owner']);
  for (const u of unions) for (const c of u.voidCases) if (roleForKey(c)) names.add(c);
  const keys: xdr.ScVal[] = [];
  for (const n of names) {
    keys.push(xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(n)]));
    keys.push(xdr.ScVal.scvSymbol(n));
  }
  return keys;
}

export async function findPersistentPowers(rpc: FallbackRpc, contractId: string, unions: SpecUnion[]) {
  const entries = await probePersistent(rpc, contractId, roleKeysFromSpec(unions));
  return addressesFromStorage(entries, 'persistent');
}

/** Shallow look at a contract that holds power: what kind of contract is it? */
export async function classifyContract(
  rpc: FallbackRpc,
  contractId: string,
): Promise<Extract<Control, { type: 'contract' }> | Extract<Control, { type: 'unknown' }>> {
  let inst: Awaited<ReturnType<typeof readInstance>>;
  try {
    inst = await readInstance(rpc, contractId);
  } catch (e) {
    return {
      type: 'unknown',
      reason: `Could not read contract ${contractId}: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
  const executable: Executable = inst.executable;
  if (executable.kind === 'stellar_asset') {
    return {
      type: 'contract',
      contractKind: 'stellar_asset',
      executable,
      reason: 'Stellar Asset Contract (built into the network).',
    };
  }
  if (executable.kind === 'external_ref') {
    return {
      type: 'contract',
      contractKind: 'unknown',
      executable,
      reason: `Runs code from CAP-85 owner ${executable.owner}.`,
    };
  }
  const code = await readCode(rpc, executable.wasmHash);
  const names = code.functions.map((f) => f.name);
  const hasName = (re: RegExp) => names.some((n) => re.test(n));
  if (code.isCustomAccount) {
    return {
      type: 'contract',
      contractKind: 'custom_account',
      executable,
      reason: 'Custom account contract (exports __check_auth): its own code decides which signatures count.',
    };
  }
  if (hasName(/^(schedule|queue|propose)/) && hasName(/^execute/) && hasName(/delay|eta|timelock/)) {
    const c: Extract<Control, { type: 'contract' }> = {
      type: 'contract',
      contractKind: 'timelock',
      executable,
      reason:
        'Looks like a timelock (schedule/propose + execute + delay functions). Heuristic from the spec.',
    };
    const delay = inst.storage.find((e) => /delay/i.test(renderScVal(e.key)));
    if (delay?.val.type === 'scvU64') c.delaySeconds = Number(delay.val.u64);
    if (delay?.val.type === 'scvU32') {
      // OpenZeppelin's Stellar timelock, and contracts that follow it, count the delay in ledgers and store it as u32.
      c.delayLedgers = delay.val.u32;
      c.delaySeconds = delay.val.u32 * SECONDS_PER_LEDGER;
      c.reason += ' Its delay is stored as a u32, which is read as a number of ledgers.';
    }
    const bypass = names.find((n) => /bypass/.test(n));
    if (bypass) c.reason += ` It also has ${bypass}(), which may skip the delay.`;
    return c;
  }
  // Both names must be about signers: a lending contract has thresholds and approvals too.
  if (
    hasName(/^(get_)?(threshold|required_signatures)$/) &&
    hasName(/^(get_|total_|is_)?(signers?|owners?)$/)
  ) {
    return {
      type: 'contract',
      contractKind: 'multisig',
      executable,
      reason: 'Looks like a multisig (threshold and signer functions). Heuristic from the spec.',
    };
  }
  if (code.capabilities.create_executable_tag) {
    return {
      type: 'contract',
      contractKind: 'fleet_owner',
      executable,
      reason: 'Can write CAP-85 executable tags: it sets the code for contracts that reference it.',
    };
  }
  return {
    type: 'contract',
    contractKind: 'unknown',
    executable,
    reason: 'Its functions do not show what kind of contract this is.',
  };
}

export async function resolveControl(rpc: FallbackRpc, address: string): Promise<Control> {
  if (address.startsWith('G')) return resolveAccountControl(rpc.config, address);
  if (address.startsWith('C')) return classifyContract(rpc, address);
  return { type: 'unknown', reason: 'Address type not analyzed.' };
}

export function powerEvidence(rpc: FallbackRpc, address: string): Evidence[] {
  const net = rpc.config.network;
  if (address.startsWith('G')) {
    return [
      { label: 'Account signers and thresholds (Horizon)', url: horizonAccountUrl(net, address) },
      { label: 'Account on StellarExpert', url: explorerUrl(net, 'account', address) },
    ];
  }
  if (address.startsWith('C'))
    return [{ label: 'Contract on StellarExpert', url: explorerUrl(net, 'contract', address) }];
  return [];
}
