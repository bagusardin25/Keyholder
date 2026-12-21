/** Finds the addresses that hold power over a contract and works out who controls each one. */
import { xdr } from '@stellar/stellar-sdk';
import { analyzeWasm } from './code.ts';
import type { SpecUnion } from './contract-meta.ts';
import { resolveAccountControl } from './control.ts';
import { probePersistent, readInstance, readWasm } from './ledger.ts';
import { explorerUrl, horizonAccountUrl, type FallbackRpc } from './network.ts';
import { findAddresses, renderScVal } from './scval.ts';
import type { Control, Evidence, Executable, Power, Role } from './types.ts';

/** First match wins. Keys are matched case-insensitively against the rendered storage key. */
const ROLE_PATTERNS: { re: RegExp; role: Role }[] = [
  { re: /owner/i, role: 'owner' },
  { re: /guardian|pauser|emergency|sentinel/i, role: 'guardian' },
  { re: /minter/i, role: 'minter' },
  { re: /admin|governor|governance|^gov|authority|council|controller|manager|upgrader|setter/i, role: 'admin' },
  { re: /operator|keeper|executor|relayer/i, role: 'operator' },
];

export function roleForKey(key: string): Role | undefined {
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

export interface KnownContract {
  contractId: string;
  name: string;
  kind: Extract<Control, { type: 'contract' }>['contractKind'];
  description: string;
  delaySeconds?: number;
}

/** Shallow look at a contract that holds power: what kind of contract is it? */
export async function classifyContract(
  rpc: FallbackRpc,
  contractId: string,
  known: KnownContract[] = [],
): Promise<Extract<Control, { type: 'contract' }> | Extract<Control, { type: 'unknown' }>> {
  const k = known.find((x) => x.contractId === contractId);
  if (k) {
    const c: Extract<Control, { type: 'contract' }> = { type: 'contract', contractKind: k.kind, reason: `Keyholder demo fixture: ${k.description}` };
    if (k.delaySeconds !== undefined) c.delaySeconds = k.delaySeconds;
    return c;
  }
  let inst;
  try {
    inst = await readInstance(rpc, contractId);
  } catch (e) {
    return { type: 'unknown', reason: `Could not read contract ${contractId}: ${e instanceof Error ? e.message : String(e)}` };
  }
  const executable: Executable = inst.executable;
  if (executable.kind === 'stellar_asset') {
    return { type: 'contract', contractKind: 'stellar_asset', executable, reason: 'Stellar Asset Contract (built into the network).' };
  }
  if (executable.kind === 'external_ref') {
    return { type: 'contract', contractKind: 'unknown', executable, reason: `Runs code from CAP-85 owner ${executable.owner}.` };
  }
  const code = analyzeWasm(await readWasm(rpc, executable.wasmHash));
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
      reason: 'Looks like a timelock (schedule/propose + execute + delay functions). Heuristic from the spec.',
    };
    const delay = inst.storage.find((e) => /delay/i.test(renderScVal(e.key)));
    if (delay && (delay.val.type === 'scvU64' || delay.val.type === 'scvU32')) {
      c.delaySeconds = Number(delay.val.type === 'scvU64' ? delay.val.u64 : delay.val.u32);
    }
    return c;
  }
  if (hasName(/^(approve|confirm|sign)/) && hasName(/threshold|signers/)) {
    return { type: 'contract', contractKind: 'multisig', executable, reason: 'Looks like a multisig (approve + threshold functions). Heuristic from the spec.' };
  }
  if (code.capabilities.create_executable_tag) {
    return { type: 'contract', contractKind: 'fleet_owner', executable, reason: 'Can write CAP-85 executable tags: it sets the code for contracts that reference it.' };
  }
  return { type: 'contract', contractKind: 'unknown', executable, reason: 'A contract; Keyholder could not tell what governs it.' };
}

export async function resolveControl(rpc: FallbackRpc, address: string, known: KnownContract[]): Promise<Control> {
  if (address.startsWith('G')) return resolveAccountControl(rpc.config, address);
  if (address.startsWith('C')) return classifyContract(rpc, address, known);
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
  if (address.startsWith('C')) return [{ label: 'Contract on StellarExpert', url: explorerUrl(net, 'contract', address) }];
  return [];
}
