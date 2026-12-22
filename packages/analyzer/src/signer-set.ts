/**
 * Finds "m of n" for a contract that several signers run together. The numbers come from the
 * contract itself: its stored settings, or its own read functions. They are not proven.
 */
import { xdr } from '@stellar/stellar-sdk';
import { simulateRead } from './ledger.ts';
import type { FallbackRpc } from './network.ts';
import { addressToString, renderScVal } from './scval.ts';
import type { CodeFacts } from './types.ts';

export interface SignerSet {
  required: number;
  total: number;
  /** True when the signers are in groups, so that `required` is the fewest that suffice and not any so many. */
  grouped?: true;
  /** Signers that are Stellar addresses. Empty when the signers are keys inside the contract. */
  members: string[];
  /** Where the numbers were read: `Config`, `threshold() and get_signers()`. */
  from: string;
}

const LIST = /^(owners?|signers?|members|approvers|guardians)$/i;
const THRESHOLD =
  /^(threshold|quorum|required|(required|min)_?(signatures|signers|approvals|votes)|(approval|signature)_?threshold)$/i;

type Entry = { key: xdr.ScVal; val: xdr.ScVal };

/** A list of signers next to a threshold in instance storage, as two entries or inside one. */
export function storedSignerSet(storage: Entry[]): SignerSet | undefined {
  const together = pair(storage);
  if (together) return { ...together, from: 'storage' };
  for (const { key, val } of storage) {
    const inside = val.type === 'scvMap' ? pair(val.map ?? []) : undefined;
    if (inside) return { ...inside, from: renderScVal(key) };
  }
  return undefined;
}

function pair(entries: Entry[]): Omit<SignerSet, 'from'> | undefined {
  const named = (re: RegExp) => entries.find((e) => re.test(renderScVal(e.key)))?.val;
  const list = named(LIST);
  const threshold = named(THRESHOLD);
  if (!list || threshold?.type !== 'scvU32') return undefined;
  // A set of addresses is stored as a map with the addresses as keys.
  const items =
    list.type === 'scvVec'
      ? (list.vec ?? [])
      : list.type === 'scvMap'
        ? (list.map ?? []).map((e) => e.key)
        : [];
  const members = items.flatMap((v) => (v.type === 'scvAddress' ? (addressToString(v.address) ?? []) : []));
  if (members.length !== items.length || !plausible(threshold.u32, members.length)) return undefined;
  return { required: threshold.u32, total: members.length, members };
}

const plausible = (required: number, total: number) =>
  Number.isInteger(required) && Number.isInteger(total) && required >= 1 && total >= required;

/** Reads m of n from the contract's own read functions, such as threshold() and total_signers(). */
export async function reportedSignerSet(
  rpc: FallbackRpc,
  id: string,
  code: CodeFacts,
): Promise<SignerSet | undefined> {
  const getter = (names: string[]) =>
    names.find((n) => code.functions.some((f) => f.name === n && f.inputs.length === 0));
  const read = (name: string) => simulateRead(rpc, id, name);
  const threshold = getter(['threshold', 'get_threshold']);
  const signers = getter(['total_signers', 'get_signers', 'signers', 'get_owners', 'owners']);
  if (threshold && signers) {
    const [required, list] = await Promise.all([read(threshold), read(signers)]);
    const total = Array.isArray(list) ? list.length : Number(list);
    return plausible(Number(required), total)
      ? { required: Number(required), total, members: [], from: `${threshold}() and ${signers}()` }
      : undefined;
  }
  const config = getter(['get_config']);
  const grouped = config && groupedSignerSet(await read(config));
  return grouped ? { ...grouped, grouped: true, members: [], from: `${config}()` } : undefined;
}

/**
 * Chainlink's many-chain multisig puts signers in groups, and groups in groups. A group agrees when
 * `quorum` of its signers and subgroups agree; group 0 decides. This counts the fewest signers that suffice.
 */
export function groupedSignerSet(config: unknown): { required: number; total: number } | undefined {
  const c = config as
    | { signers?: { group?: number }[]; group_quorums?: ArrayLike<number>; group_parents?: ArrayLike<number> }
    | undefined;
  const { signers, group_quorums: quorums, group_parents: parents } = c ?? {};
  if (!Array.isArray(signers) || !quorums?.length || quorums.length !== parents?.length) return undefined;
  const fewest: number[] = [];
  // A parent always has a lower number than its subgroups, so the last group comes first.
  for (let g = quorums.length - 1; g >= 0; g--) {
    const quorum = quorums[g]!;
    const votes = signers.filter((s) => s.group === g).map(() => 1);
    for (let sub = g + 1; sub < quorums.length; sub++)
      if (parents[sub] === g && quorums[sub]) votes.push(fewest[sub]!);
    votes.sort((a, b) => a - b);
    fewest[g] = votes.length < quorum ? Infinity : votes.slice(0, quorum).reduce((sum, n) => sum + n, 0);
  }
  const required = fewest[0]!;
  return plausible(required, signers.length) ? { required, total: signers.length } : undefined;
}

/** Names that access-control contracts give to roles that can pass a call on. */
const ROLES = ['admin', 'proposer', 'bypasser', 'executor', 'operator'];
const MAX_MEMBERS = 5;

/** Role members that a contract does not show in its instance storage but reports, as OpenZeppelin's access control does. */
export async function reportedRoleMembers(rpc: FallbackRpc, id: string, code: CodeFacts): Promise<string[]> {
  const takes = (name: string, ...types: string[]) =>
    code.functions.some((f) => f.name === name && f.inputs.map((i) => i.type).join() === types.join());
  if (!takes('get_role_member_count', 'symbol')) return [];
  const symbolFirst = takes('get_role_member', 'symbol', 'u32');
  if (!symbolFirst && !takes('get_role_member', 'u32', 'symbol')) return [];
  const read = (fn: string, ...args: xdr.ScVal[]) => simulateRead(rpc, id, fn, ...args);
  const roles = ROLES.flatMap((r) => [r, r.toUpperCase()]).map((r) => xdr.ScVal.scvSymbol(r));
  const members = await Promise.all(
    roles.map(async (role) => {
      const count = Math.min(Number((await read('get_role_member_count', role)) ?? 0), MAX_MEMBERS);
      return Promise.all(
        Array.from({ length: count }, (_, i) => {
          const index = xdr.ScVal.scvU32(i);
          return read('get_role_member', ...(symbolFirst ? [role, index] : [index, role]));
        }),
      );
    }),
  );
  return [...new Set(members.flat().filter((m) => typeof m === 'string'))];
}
