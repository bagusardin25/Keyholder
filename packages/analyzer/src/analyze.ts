/** `inspectContract`: one contract ID in, one ContractReport out. */
import { StrKey } from '@stellar/stellar-sdk';
import { readCode } from './code-cache.ts';
import type { SpecUnion } from './contract-meta.ts';
import { SOROBAN_ACCOUNT_AUTH_SOURCE } from './control.ts';
import { followControllers } from './controllers.ts';
import { readExecutableTag, readInstance, readNetworkProtocol, simulateRead } from './ledger.ts';
import { explorerUrl, FallbackRpc, NETWORKS, type RpcOptions } from './network.ts';
import {
  type AddressRef,
  addressesFromStorage,
  findPersistentPowers,
  powerEvidence,
  preparedUpgrade,
  resolveControl,
} from './powers.ts';
import { proveFleet, proveUpgrades, type RawProof, readOutcome } from './proof.ts';
import { readinessChecks } from './readiness.ts';
import { SAC_DOCS, SAC_FUNCTIONS } from './sac.ts';
import { renderScVal } from './scval.ts';
import { proveSource, type SourceOptions } from './source.ts';
import { standardsChecklist } from './standards.ts';
import { provenPaths, summarize } from './summary.ts';
import {
  type CodeFacts,
  type ContractReport,
  type Control,
  type Controller,
  type Evidence,
  KeyholderError,
  type Network,
  type Power,
  type Role,
  type UpgradeProof,
} from './types.ts';

export const ANALYZER_VERSION = '0.7.0';

const UNRESOLVED: Control = { type: 'unknown', reason: 'not resolved' };
/** Callers to try first when an upgrade function takes the caller as an argument. */
const CALLER_ORDER: Role[] = ['admin', 'owner', 'operator', 'guardian', 'minter'];

export interface FixtureLabel {
  contractId: string;
  name: string;
  description: string;
}

/** The parts of a read, in the order in which they finish. */
export type ReadStep = 'contract' | 'code' | 'upgrade' | 'signers';

export interface InspectOptions extends RpcOptions {
  network: Network;
  /** Keyholder's own demo contracts. This only adds a label to the report; they are read like any other contract. */
  fixtures?: FixtureLabel[];
  /** Pass the same map to many calls in one run, so an account that controls many contracts is read once. */
  controls?: Map<string, Promise<Control>>;
  source?: SourceOptions;
  /** Called when a part of the read is done. A read that fails stops calling it. */
  onStep?: (step: ReadStep) => void;
}

export async function inspectContract(contractId: string, opts: InspectOptions): Promise<ContractReport> {
  const id = contractId.trim();
  if (!StrKey.isValidContract(id)) {
    throw new KeyholderError(
      'invalid_id',
      `"${contractId}" is not a valid contract ID (expected a C… strkey).`,
    );
  }
  const config = NETWORKS[opts.network];
  const rpc = new FallbackRpc(config, opts);
  const notes: string[] = [];

  const [inst, net] = await Promise.all([readInstance(rpc, id), readNetworkProtocol(rpc)]);
  const executable = inst.executable;
  opts.onStep?.('contract');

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
    const { metaRaw, ...facts } = await readCode(rpc, codeHash);
    code = facts;
    unions = metaRaw.unions;
    if (metaRaw.undecodable.length) notes.push(`Could not decode: ${metaRaw.undecodable.join(', ')}.`);
    if (!facts.callGraphComplete)
      notes.push('The code section could not be fully decoded; upgrade paths are based on imports only.');
  }

  opts.onStep?.('code');

  const sourceLookup = code && proveSource(code, opts.source);

  // Where power lives: instance storage, role-like persistent keys from the spec, and the CAP-85 owner.
  const fromInstance = addressesFromStorage(inst.storage, 'instance');
  const fromPersistent = code ? await findPersistentPowers(rpc, id, unions) : { powers: [], references: [] };
  const found: (AddressRef & { role: Role })[] = [...fromInstance.powers, ...fromPersistent.powers];
  if (executable.kind === 'external_ref') {
    found.push({
      address: executable.owner,
      foundAt: `executable.external_ref (tag "${executable.tag}")`,
      storage: 'executable',
      role: 'external_ref_owner',
    });
  }
  const unique = dedupe(found);

  const controls = new Map<string, Control>();
  const resolveAll = async (addresses: string[]) => {
    const todo = [...new Set(addresses)].filter((a) => !controls.has(a));
    const read = (a: string) => {
      const shared = opts.controls?.get(a) ?? resolveControl(rpc, a);
      opts.controls?.set(a, shared);
      return shared;
    };
    for (const [a, c] of await Promise.all(todo.map(async (a) => [a, await read(a)] as const)))
      controls.set(a, c);
  };
  const resolvingFound = resolveAll(unique.map((p) => p.address));

  const prepared = code?.upgradePaths.length ? preparedUpgrade(inst.storage, code.wasmHash) : undefined;

  // Who really authorizes an upgrade: simulate it, on the contract itself or on the CAP-85 owner it follows.
  let raw: RawProof[] = [];
  const fleetOwner = executable.kind === 'external_ref' ? executable.owner : undefined;
  if (code && (fleetOwner || code.upgradePaths.length)) {
    try {
      raw =
        executable.kind === 'external_ref'
          ? await proveOwner(rpc, executable.owner, executable.tag, code.wasmHash)
          : await proveUpgrades({
              contractId: id,
              wasmHash: code.wasmHash,
              code,
              callers: callersFrom(unique),
              prepared: prepared?.wasmHash,
              passphrase: config.passphrase,
              simulate: async (tx, newCode) =>
                readOutcome(await rpc.call((s) => s.simulateTransaction(tx)), id, undefined, { newCode }),
            });
    } catch (e) {
      notes.push(
        `The upgrade could not be simulated, so who can upgrade is read from storage only. ${e instanceof Error ? e.message : String(e)}`,
      );
    }
    for (const p of raw.filter((x) => x.status === 'proven')) {
      for (const address of p.signers) {
        if (!unique.some((u) => u.address === address))
          unique.push({
            address,
            foundAt: `${p.fn}()${fleetOwner ? ' on the fleet owner' : ''}`,
            storage: 'simulation',
            role: 'upgrade_signer',
          });
      }
    }
  }

  opts.onStep?.('upgrade');

  await resolvingFound;
  await resolveAll(unique.map((p) => p.address)); // signers that only the simulation showed
  const proofs: UpgradeProof[] = raw.map((p) => ({
    ...p,
    ...(fleetOwner ? { owner: fleetOwner } : {}),
    signers: p.signers.map((address) => ({ address, control: controls.get(address) ?? UNRESOLVED })),
  }));

  // A contract has to sign: find out who runs that contract.
  let controllers: Controller[] = [];
  const [contractSigner] = provenPaths(proofs).flatMap((p) =>
    p.signers
      .filter((s) => s.control.type === 'contract' && s.address !== id)
      .map((s) => ({ address: s.address, txXdr: p.txXdr })),
  );
  if (contractSigner && code) {
    controllers = await followControllers({
      rpc,
      target: id,
      wasmHash: code.wasmHash,
      storage: inst.storage,
      signer: contractSigner.address,
      txXdr: contractSigner.txXdr,
      resolve: async (addresses) => {
        await resolveAll(addresses);
        return controls;
      },
      onGap: (e) =>
        notes.push(
          `Who runs the contract that has to sign could not be read. ${e instanceof Error ? e.message : String(e)}`,
        ),
    });
  }
  opts.onStep?.('signers');
  const powers: Power[] = unique.map((p) => ({
    ...p,
    control: controls.get(p.address) ?? UNRESOLVED,
    evidence: powerEvidence(rpc, p.address),
  }));
  if (
    powers.some(
      (p) => p.control.type === 'single_key' || p.control.type === 'multisig' || p.control.type === 'locked',
    )
  ) {
    powers.forEach((p) => {
      if (p.address.startsWith('G'))
        p.evidence.push({
          label: 'How Soroban checks account signatures (medium threshold)',
          url: SOROBAN_ACCOUNT_AUTH_SOURCE,
        });
    });
  }

  const source = await sourceLookup;
  const functions = code?.functions ?? (executable.kind === 'stellar_asset' ? SAC_FUNCTIONS : []);
  const evidence: Evidence[] = [
    { label: 'Contract on StellarExpert', url: explorerUrl(opts.network, 'contract', id) },
    {
      label: `Ledger ${net.sequence} on StellarExpert`,
      url: explorerUrl(opts.network, 'ledger', net.sequence),
    },
    {
      label: `Instance last modified at ledger ${inst.lastModifiedLedger}`,
      url: explorerUrl(opts.network, 'ledger', inst.lastModifiedLedger),
    },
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
    summary: summarize(executable, code, powers, proofs, controllers),
    powers,
    proofs,
    controllers,
    readiness: [],
    standards: standardsChecklist({
      executable,
      ...(code ? { code } : {}),
      ...(source ? { source } : {}),
      functions,
      powers,
      proofs,
      controllers,
    }),
    evidence,
    notes,
  };
  if (inst.liveUntilLedger !== undefined) report.instance.liveUntilLedger = inst.liveUntilLedger;
  if (code) report.code = code;
  if (source) report.source = source;
  if (prepared) report.prepared = prepared;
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
  const fixture = opts.fixtures?.find((f) => f.contractId === id);
  if (fixture) report.fixture = { name: fixture.name, description: fixture.description };
  return report;
}

/** Reads a CAP-85 owner like any other contract, then simulates the function that rewrites the tag. */
async function proveOwner(
  rpc: FallbackRpc,
  owner: string,
  tag: string,
  wasmHash: string,
): Promise<RawProof[]> {
  const inst = await readInstance(rpc, owner);
  if (inst.executable.kind !== 'wasm') return [];
  const { metaRaw, ...code } = await readCode(rpc, inst.executable.wasmHash);
  const persistent = await findPersistentPowers(rpc, owner, metaRaw.unions);
  return proveFleet({
    contractId: owner,
    wasmHash,
    code,
    callers: callersFrom([...addressesFromStorage(inst.storage, 'instance').powers, ...persistent.powers]),
    passphrase: rpc.config.passphrase,
    simulate: async (tx) =>
      readOutcome(await rpc.call((s) => s.simulateTransaction(tx)), owner, undefined, { tag }),
    tag,
  });
}

function callersFrom(powers: { address: string; role: Role }[]): string[] {
  return [...powers].sort((a, b) => rank(a.role) - rank(b.role)).map((p) => p.address);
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
