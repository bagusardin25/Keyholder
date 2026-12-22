/**
 * Turns contract bytecode into CodeFacts: which host functions it can call,
 * from which exported functions, and which functions look privileged.
 */
import { hash } from '@stellar/stellar-sdk';
import { type ContractMeta, readContractMeta } from './contract-meta.ts';
import type { Capability, CodeFacts, Fn, UpgradePath } from './types.ts';
import { parseWasm, type Reachability, reachableImports, type WasmModule } from './wasm.ts';

/** Host function ids from rs-soroban-env `env.json` (module export letter + function export). */
export const CAPABILITY_IMPORTS: Record<Capability, readonly string[]> = {
  replace_code: ['l.6'],
  switch_to_external_ref: ['l.j'],
  create_executable_tag: ['l.h'],
  deploy_contract: ['l.3', 'l.e', 'l.i'],
  require_auth: ['a.0', 'a._'],
  verify_ml_dsa: ['c.A', 'c.B', 'c.C'],
};

export const HOST_FUNCTION_NAMES: Record<string, string> = {
  'l.6': 'update_current_contract_wasm',
  'l.j': 'update_current_contract_executable_ref',
  'l.h': 'create_executable_tag',
  'l.3': 'create_contract',
  'l.e': 'create_contract_with_constructor',
  'l.i': 'create_external_ref_contract',
  'a.0': 'require_auth',
  'a._': 'require_auth_for_args',
  'd._': 'call',
  'd.0': 'try_call',
  'c.A': 'verify_sig_ml_dsa_44',
  'c.B': 'verify_sig_ml_dsa_65',
  'c.C': 'verify_sig_ml_dsa_87',
};

const CROSS_CONTRACT = ['d._', 'd.0'];
const CAPABILITIES = Object.keys(CAPABILITY_IMPORTS) as Capability[];

/** Name patterns for functions that usually need a privileged caller. Order: first match wins. */
const PRIVILEGED_NAMES: { re: RegExp; reason: string }[] = [
  { re: /^(upgrade|migrate)/, reason: 'name suggests a code upgrade or migration' },
  {
    re: /(set|transfer|change|accept|propose|renounce|update)_(admin|owner|ownership|governor|governance|manager|authority)/,
    reason: 'changes who holds a privileged role',
  },
  {
    re: /^(add|remove|set)_(signer|admin|minter|operator|guardian|pauser|keeper)/,
    reason: 'manages a privileged role',
  },
  { re: /^(mint|clawback|set_authorized)$/, reason: 'issuer-style power over balances' },
  { re: /^set_/, reason: 'setter: changes a stored parameter' },
];

export function analyzeWasm(bytes: Uint8Array): CodeFacts & { metaRaw: ContractMeta } {
  const mod = parseWasm(bytes);
  const meta = readContractMeta(mod);
  const reach = mod.callGraphComplete ? reachableImports(mod) : new Map<string, Reachability>();
  const importIds = new Set(mod.imports.filter((i) => i.kind === 'func').map((i) => i.id));
  const has = (c: Capability) => CAPABILITY_IMPORTS[c].some((id) => importIds.has(id));
  const capabilities = Object.fromEntries(CAPABILITIES.map((c) => [c, has(c)])) as Record<
    Capability,
    boolean
  >;

  const exportedFns = new Set(mod.exports.filter((e) => e.kind === 'func').map((e) => e.name));
  const specByName = new Map(meta.functions.map((f) => [f.name, f]));
  const names = [...new Set([...meta.functions.map((f) => f.name), ...exportedFns])].filter(
    (n) => !n.startsWith('_') || n === '__check_auth' || n === '__constructor',
  );

  const functions: Fn[] = names.map((name) => {
    const spec = specByName.get(name);
    const r = reach.get(name);
    const reaches = r ? capsIn(r.direct) : [];
    const mayReach = r ? capsIn(r.withIndirect).filter((c) => !reaches.includes(c)) : [];
    const fn: Fn = {
      name,
      inputs: spec?.inputs ?? [],
      outputs: spec?.outputs ?? [],
      reaches,
      mayReach,
    };
    const privileged = privilegeReason(fn);
    if (privileged) fn.privileged = { reason: privileged };
    return fn;
  });

  const upgradePaths: UpgradePath[] = [];
  for (const [fnName, r] of reach) {
    for (const capability of ['replace_code', 'switch_to_external_ref'] as const) {
      const ids = CAPABILITY_IMPORTS[capability];
      const direct = ids.some((id) => r.direct.has(id));
      const indirect = !direct && ids.some((id) => r.withIndirect.has(id));
      if (!direct && !indirect) continue;
      upgradePaths.push({
        fn: fnName,
        capability,
        via: direct ? 'direct' : 'indirect',
        authCheckReachable:
          CAPABILITY_IMPORTS.require_auth.some((id) => r.withIndirect.has(id)) ||
          CROSS_CONTRACT.some((id) => r.withIndirect.has(id)),
      });
    }
  }

  const sdk = meta.meta.rssdkver;
  const facts: CodeFacts & { metaRaw: ContractMeta } = {
    wasmHash: Buffer.from(hash(Buffer.from(bytes))).toString('hex'),
    sizeBytes: bytes.length,
    meta: meta.meta,
    imports: [...importIds].sort(),
    capabilities,
    upgradePaths: upgradePaths.sort((a, b) =>
      a.via === b.via ? a.fn.localeCompare(b.fn) : a.via === 'direct' ? -1 : 1,
    ),
    functions,
    callGraphComplete: mod.callGraphComplete,
    isCustomAccount: exportedFns.has('__check_auth'),
    metaRaw: meta,
  };
  if (meta.interfaceProtocol !== undefined) facts.interfaceProtocol = meta.interfaceProtocol;
  if (meta.preRelease !== undefined) facts.preRelease = meta.preRelease;
  if (meta.meta.rsver) facts.rustVersion = meta.meta.rsver;
  if (sdk) facts.sdkVersion = sdk.split('#')[0]!;
  if (meta.meta.source_repo) facts.sourceRepo = meta.meta.source_repo;
  return facts;
}

function capsIn(ids: Set<string>): Capability[] {
  return CAPABILITIES.filter((c) => CAPABILITY_IMPORTS[c].some((id) => ids.has(id)));
}

const EMERGENCY_WORD = /(^|_)(un)?(paused?|freeze|frozen|halt(ed)?|shutdown|emergency|kill)(_|$)/;

/** A function that stops a contract or starts it again. Reading that state, or naming who may do it, is not that. */
export function isEmergencyPower({
  name,
  inputs,
  outputs,
}: Pick<Fn, 'name' | 'inputs' | 'outputs'>): boolean {
  if (!EMERGENCY_WORD.test(name) || /_(admins?|guardians?|managers?|roles?)$/.test(name)) return false;
  const onlyReads =
    /^(get|is|has|require|assert|migrate)_/.test(name) ||
    (/_paused$/.test(name) && !name.startsWith('set_')) ||
    (inputs.length === 0 && outputs.some((o) => !/void/.test(o)));
  return !onlyReads;
}

function privilegeReason(fn: Fn): string | undefined {
  const { name, reaches } = fn;
  if (reaches.includes('replace_code'))
    return 'calls update_current_contract_wasm (replaces this contract’s code)';
  if (reaches.includes('switch_to_external_ref'))
    return 'calls update_current_contract_executable_ref (moves this contract onto a CAP-85 fleet reference)';
  if (reaches.includes('create_executable_tag'))
    return 'writes a CAP-85 executable tag (changes code for a fleet)';
  if (name === '__check_auth') return 'custom account: decides which signatures authorize this address';
  if (isEmergencyPower(fn)) return 'emergency power';
  return PRIVILEGED_NAMES.find((p) => p.re.test(name))?.reason;
}

export type { WasmModule };
