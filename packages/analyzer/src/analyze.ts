/** `inspectContract`: one contract ID in, one ContractReport out. */
import { StrKey } from '@stellar/stellar-sdk';
import { analyzeWasm } from './code.ts';
import type { SpecUnion } from './contract-meta.ts';
import { SOROBAN_ACCOUNT_AUTH_SOURCE } from './control.ts';
import { readExecutableTag, readInstance, readNetworkProtocol, readWasm, simulateRead } from './ledger.ts';
import { explorerUrl, FallbackRpc, NETWORKS, type RpcOptions } from './network.ts';
import {
  addressesFromStorage,
  findPersistentPowers,
  powerEvidence,
  resolveControl,
  type AddressRef,
  type KnownContract,
} from './powers.ts';
import { proveUpgrades, readOutcome, type RawProof } from './proof.ts';
import { readinessChecks } from './readiness.ts';
import { SAC_DOCS, SAC_FUNCTIONS } from './sac.ts';
import { renderScVal } from './scval.ts';
import { standardsChecklist } from './standards.ts';
import { summarize } from './summary.ts';
import {
  KeyholderError,
  type CodeFacts,
  type ContractReport,
  type Control,
  type Evidence,
  type Network,
  type Power,
  type Role,
  type UpgradeProof,
} from './types.ts';

export const ANALYZER_VERSION = '0.2.0';

const UNRESOLVED: Control = { type: 'unknown', reason: 'not resolved' };
/** Callers to try first when an upgrade function takes the caller as an argument. */
const CALLER_ORDER: Role[] = ['admin', 'owner', 'operator', 'guardian', 'minter'];

export interface InspectOptions extends RpcOptions {
  network: Network;
  /** Contracts Keyholder knows (its own fixtures). Used to label demo contracts and their roles. */
  known?: (KnownContract & { fixtureName?: string })[];
}

export async function inspectContract(contractId: string, opts: InspectOptions): Promise<ContractReport> {
  const id = contractId.trim();
  if (!StrKey.isValidContract(id)) {
    throw new KeyholderError('invalid_id', `"${contractId}" is not a valid contract ID (expected a C… strkey).`);
  }
  const config = NETWORKS[opts.network];
  const rpc = new FallbackRpc(config, opts);
  const known = opts.known ?? [];
  const notes: string[] = [];

  const [inst, net] = await Promise.all([readInstance(rpc, id), readNetworkProtocol(rpc)]);
  const executable = inst.executable;

  let codeHash: string | undefined;
  if (executable.kind === 'wasm') codeHash = executable.wasmHash;
  if (executable.kind === 'external_ref') {
    const resolved = await readExecutableTag(rpc, executable.owner, executable.tag);
    if (resolved) {
      executable.resolvedWasmHash = resolved;
      codeHash = resolved;
    } else notes.push(`The CAP-85 tag entry "${executable.tag}" on ${executable.owner} was not found.`);
  }

  let code: CodeFacts | undefined;
  let unions: SpecUnion[] = [];
  if (codeHash) {
    const { metaRaw, ...facts } = analyzeWasm(await readWasm(rpc, codeHash));
    code = facts;
    unions = metaRaw.unions;
    if (metaRaw.undecodable.length) notes.push(`Could not decode: ${metaRaw.undecodable.join(', ')}.`);
    if (!facts.callGraphComplete) notes.push('The code section could not be fully decoded; upgrade paths are based on imports only.');
  }

  // Where power lives: instance storage, role-like persistent keys from the spec, and the CAP-85 owner.
  const fromInstance = addressesFromStorage(inst.storage, 'instance');
  const fromPersistent = code ? await findPersistentPowers(rpc, id, unions) : { powers: [], references: [] };
  const found: (AddressRef & { role: Role })[] = [...fromInstance.powers, ...fromPersistent.powers];
  if (executable.kind === 'external_ref') {
    found.push({ address: executable.owner, foundAt: `executable.external_ref (tag "${executable.tag}")`, storage: 'executable', role: 'external_ref_owner' });
  }
  const unique = dedupe(found);

  const controls = new Map<string, Control>();
  const resolveAll = async (addresses: string[]) => {
    const todo = [...new Set(addresses)].filter((a) => !controls.has(a));
    for (const [a, c] of await Promise.all(todo.map(async (a) => [a, await resolveControl(rpc, a, known)] as const))) controls.set(a, c);
  };
  const resolvingFound = resolveAll(unique.map((p) => p.address));

  // Who really authorizes an upgrade: simulate it on the live contract. Only for code the contract stores itself.
  let raw: RawProof[] = [];
  if (code && executable.kind === 'wasm' && code.upgradePaths.length) {
    const callers = [...unique].sort((a, b) => rank(a.role) - rank(b.role)).map((p) => p.address);
    try {
      raw = await proveUpgrades({
        contractId: id,
        wasmHash: executable.wasmHash,
        code,
        callers,
        passphrase: config.passphrase,
        simulate: async (tx) => readOutcome(await rpc.call((s) => s.simulateTransaction(tx)), id),
      });
    } catch (e) {
      notes.push(`The upgrade could not be simulated, so who can upgrade is read from storage only. ${e instanceof Error ? e.message : String(e)}`);
    }
    for (const p of raw.filter((x) => x.status === 'proven')) {
      for (const address of p.signers) {
        if (!unique.some((u) => u.address === address)) unique.push({ address, foundAt: `${p.fn}() simulation`, storage: 'simulation', role: 'upgrade_signer' });
      }
    }
  }

  await resolvingFound;
  await resolveAll(unique.map((p) => p.address)); // signers that only the simulation showed
  const proofs: UpgradeProof[] = raw.map((p) => ({ ...p, signers: p.signers.map((address) => ({ address, control: controls.get(address) ?? UNRESOLVED })) }));
  const powers: Power[] = unique.map((p) => ({
    ...p,
    control: controls.get(p.address) ?? UNRESOLVED,
    evidence: powerEvidence(rpc, p.address),
  }));
  if (powers.some((p) => p.control.type === 'single_key' || p.control.type === 'multisig' || p.control.type === 'locked')) {
    powers.forEach((p) => {
      if (p.address.startsWith('G')) p.evidence.push({ label: 'How Soroban checks account signatures (medium threshold)', url: SOROBAN_ACCOUNT_AUTH_SOURCE });
    });
  }

  const functions = code?.functions ?? (executable.kind === 'stellar_asset' ? SAC_FUNCTIONS : []);
  const evidence: Evidence[] = [
    { label: 'Contract on StellarExpert', url: explorerUrl(opts.network, 'contract', id) },
    { label: `Ledger ${net.sequence} on StellarExpert`, url: explorerUrl(opts.network, 'ledger', net.sequence) },
    { label: `Instance last modified at ledger ${inst.lastModifiedLedger}`, url: explorerUrl(opts.network, 'ledger', inst.lastModifiedLedger) },
  ];

  const report: ContractReport = {
    analyzerVersion: ANALYZER_VERSION,
    network: opts.network,
    contractId: id,
    asOfLedger: Math.max(inst.latestLedger, net.sequence),
    networkProtocol: net.protocolVersion,
    fetchedAt: new Date().toISOString(),
    rpcUrl: rpc.lastUrl,
    executable,
    instance: {
      lastModifiedLedger: inst.lastModifiedLedger,
      storageKeys: inst.storage.map((e) => renderScVal(e.key)),
      references: [...fromInstance.references, ...fromPersistent.references],
    },
    summary: summarize(executable, code, powers, proofs),
    powers,
    proofs,
    readiness: [],
    standards: standardsChecklist({ executable, ...(code ? { code } : {}), functions, powers, proofs }),
    evidence,
    notes,
  };
  if (inst.liveUntilLedger !== undefined) report.instance.liveUntilLedger = inst.liveUntilLedger;
  if (code) report.code = code;
  if (executable.kind === 'stellar_asset') {
    const asset = await simulateRead(rpc, id, 'name').catch(() => undefined);
    report.builtin = { name: 'Stellar Asset Contract', functions: SAC_FUNCTIONS, docs: SAC_DOCS };
    if (typeof asset === 'string') report.builtin.asset = asset;
    report.evidence.push(SAC_DOCS);
  }
  report.readiness = readinessChecks({
    executable,
    ...(code ? { code } : {}),
    networkProtocol: net.protocolVersion,
    asOfLedger: report.asOfLedger,
    ...(inst.liveUntilLedger !== undefined ? { liveUntilLedger: inst.liveUntilLedger } : {}),
  });
  const fixture = known.find((k) => k.contractId === id && k.fixtureName);
  if (fixture?.fixtureName) report.fixture = { name: fixture.fixtureName, description: fixture.description };
  return report;
}

function rank(role: Role): number {
  const i = CALLER_ORDER.indexOf(role);
  return i === -1 ? CALLER_ORDER.length : i;
}

function dedupe<T extends { address: string; foundAt: string }>(xs: T[]): T[] {
  const seen = new Set<string>();
  return xs.filter((x) => {
    const k = `${x.address}|${x.foundAt}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
