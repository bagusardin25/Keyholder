/**
 * Shared types for Keyholder. The CLI, the web API and the web UI all use these,
 * so recorded reports and live reports always have the same shape.
 */

export type Network = 'mainnet' | 'testnet';

/** A link a reader can open to check a fact for themselves. */
export interface Evidence {
  label: string;
  url: string;
}

export type Executable =
  | { kind: 'wasm'; wasmHash: string }
  | { kind: 'stellar_asset' }
  /** CAP-85 (protocol 28): code is read from `owner`'s storage entry keyed by `tag`. */
  | { kind: 'external_ref'; owner: string; tag: string; resolvedWasmHash?: string };

/** Host functions that change what code runs, plus the auth check. Ids are from rs-soroban-env env.json. */
export type Capability =
  | 'replace_code' // l.6 update_current_contract_wasm
  | 'switch_to_external_ref' // l.j update_current_contract_executable_ref (p28)
  | 'create_executable_tag' // l.h create_executable_tag (p28): writes fleet code pointers
  | 'deploy_contract' // l.3 / l.e / l.i
  | 'require_auth' // a.0 / a._
  | 'verify_ml_dsa'; // c.A / c.B / c.C (p30)

export interface FnInput {
  name: string;
  type: string;
}

export interface Fn {
  name: string;
  inputs: FnInput[];
  outputs: string[];
  /** Why the name or the reachable host calls mark this function as privileged. */
  privileged?: { reason: string };
  /** Capabilities reachable from this export through direct calls. */
  reaches: Capability[];
  /** Extra capabilities reachable only if indirect calls (call_indirect) are followed. */
  mayReach: Capability[];
}

/** One way the contract can change its own code. */
export interface UpgradePath {
  fn: string;
  capability: 'replace_code' | 'switch_to_external_ref';
  via: 'direct' | 'indirect';
  /** A require_auth call is reachable from the same export. Not proof it guards the upgrade. */
  authCheckReachable: boolean;
}

export interface CodeFacts {
  wasmHash: string;
  sizeBytes: number;
  /** From contractenvmetav0. */
  interfaceProtocol?: number;
  preRelease?: number;
  rustVersion?: string;
  sdkVersion?: string;
  sourceRepo?: string;
  /** Every contractmetav0 key/value pair. */
  meta: Record<string, string>;
  /** Imported host functions as `module.name`, e.g. `l.6`. */
  imports: string[];
  capabilities: Record<Capability, boolean>;
  upgradePaths: UpgradePath[];
  functions: Fn[];
  /** False when the code section could not be decoded; reachability is then unknown. */
  callGraphComplete: boolean;
  isCustomAccount: boolean;
}

export type Role =
  | 'admin'
  | 'owner'
  | 'external_ref_owner'
  | 'operator'
  | 'guardian'
  | 'minter'
  /** Not named in storage; found because an upgrade simulation asked it to sign. */
  | 'upgrade_signer'
  | 'unknown';

export interface Signer {
  key: string;
  weight: number;
  type: string;
}

export interface Thresholds {
  low: number;
  med: number;
  high: number;
}

export type ContractKind =
  'stellar_asset' | 'custom_account' | 'timelock' | 'multisig' | 'fleet_owner' | 'unknown';

export type Control =
  | {
      type: 'single_key' | 'multisig';
      /** Smallest number of signers that reach the medium threshold. */
      required: number;
      total: number;
      thresholds: Thresholds;
      signers: Signer[];
      note?: string;
    }
  | { type: 'locked'; reason: string; thresholds?: Thresholds; signers?: Signer[] }
  | { type: 'not_activated'; reason: string }
  | {
      type: 'contract';
      contractKind: ContractKind;
      reason: string;
      executable?: Executable;
      delaySeconds?: number;
      /** Set when the contract counts its delay in ledgers; `delaySeconds` is then an estimate. */
      delayLedgers?: number;
      /** For a timelock: a function that, by its name, may skip the delay. */
      bypassFn?: string;
    }
  | { type: 'unknown'; reason: string };

export interface Power {
  address: string;
  /** Storage key (rendered) where the address was found. */
  foundAt: string;
  storage: 'instance' | 'persistent' | 'executable' | 'simulation';
  role: Role;
  control: Control;
  evidence: Evidence[];
}

export interface ProofSigner {
  address: string;
  control: Control;
}

/**
 * Result of simulating an upgrade call on the live contract (see `proof.ts`).
 * `proven`: the code was replaced in the simulation, and `signers` had to authorize it.
 * `anyone`: the code was replaced and no role holder had to sign.
 * Several `proven` entries for one function are alternatives; the signers inside one entry are all needed.
 */
export interface UpgradeProof {
  fn: string;
  /** The CAP-85 owner, when the simulated call is on it and not on the inspected contract. */
  owner?: string;
  /** `replace`: the code changed in that call. `propose`: the call only started or scheduled the change. */
  step: 'replace' | 'propose';
  status: 'proven' | 'anyone' | 'not_proven';
  signers: ProofSigner[];
  /** True when no other address can stand in for `signers`. */
  exhaustive: boolean;
  /** Role holders from storage that the contract turned away as callers. */
  rejectedCallers: string[];
  /** For `propose`: how far ahead the time is that the call stored, i.e. the waiting period. */
  delaySeconds?: number;
  /** For `replace`: the call takes no new code, so it finishes an upgrade that is already prepared on the ledger. */
  pending?: boolean;
  detail: string;
  /** Unsigned transaction envelope (base64). Simulate it again to check the result. */
  txXdr?: string;
}

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'info' | 'n/a';

export interface Check {
  id: string;
  title: string;
  cap?: string;
  status: CheckStatus;
  detail: string;
  evidence: Evidence[];
}

export type StandardStatus = 'met' | 'not_met' | 'unknown' | 'n/a';

export interface StandardLine {
  id: string;
  /** Our wording of the requirement. */
  requirement: string;
  /** Short attributed fragment from the SDF post, under 15 words. */
  quote: string;
  sourceHeading: string;
  status: StandardStatus;
  because: string;
  evidence: Evidence[];
}

export type CodeChange = 'yes' | 'no' | 'fleet' | 'unknown';

/**
 * Who runs a contract that has to sign. Keyholder follows contracts that sign for
 * contracts for a few steps, until it reaches accounts or cannot read further.
 */
export interface Controller {
  /** The contract that has to sign. */
  contractId: string;
  /**
   * `simulation`: a call on this contract replaced, or scheduled, the inspected contract's code.
   * `getters`: the contract itself says how many of its signers are needed, in its settings or read functions.
   * `storage`: role names in its storage. Not proven.
   */
  basis: 'simulation' | 'getters' | 'storage' | 'none';
  /** Who runs it, in one phrase: "1 key", "3 of 5 signers". */
  by: string;
  signers: ProofSigner[];
  fn?: string;
  delaySeconds?: number;
  /** A simulated call made this contract replace the code at once, although it is a timelock. */
  skipsDelay?: true;
  detail: string;
  txXdr?: string;
}

/**
 * Where the running code comes from (see `source.ts`).
 * `verified`: GitHub signed that a workflow of `repo` built this exact code, and the signature is valid.
 * `declared`: the code names a repository, and nothing proves it.
 * `unchecked`: the lookup failed, so nothing is known either way.
 */
export interface SourceProof {
  status: 'verified' | 'declared' | 'none' | 'unchecked';
  /** What the metadata of the Wasm says, as it is written there. */
  declared?: string;
  /** `owner/name` on GitHub. */
  repo?: string;
  commit?: string;
  /** Branch or tag that was built. */
  ref?: string;
  detail: string;
  evidence: Evidence[];
}

/** New code that the contract names in its storage and does not run yet, from an upgrade that is not finished. */
export interface PreparedUpgrade {
  wasmHash: string;
  /** Time in seconds, stored next to the hash, that lies ahead. */
  notBefore?: number;
}

/** How Keyholder knows who can change the code. */
export type Basis =
  /** An upgrade call was simulated on the live contract. */
  | 'simulation'
  /** Inferred from role names in storage. Not proven. */
  | 'storage'
  /** Follows from the bytecode or the executable type alone. */
  | 'bytecode'
  | 'none';

export interface Summary {
  /** Can the code behind this contract ID change? `fleet` = it follows a CAP-85 owner. */
  codeCanChange: CodeChange;
  /** Who can make that change, in one phrase. */
  changedBy: string;
  basis: Basis;
  headline: string;
}

export interface ContractReport {
  analyzerVersion: string;
  network: Network;
  contractId: string;
  /** Latest ledger the RPC reported when the report was built. */
  asOfLedger: number;
  networkProtocol: number;
  fetchedAt: string;
  rpcUrl: string;
  executable: Executable;
  instance: {
    lastModifiedLedger: number;
    liveUntilLedger?: number;
    storageKeys: string[];
    /** Addresses found in storage under keys that do not look like roles (tokens, oracles, pools). */
    references: { address: string; foundAt: string; storage: Power['storage'] }[];
  };
  code?: CodeFacts;
  /** Set together with `code`. */
  source?: SourceProof;
  /** Built-in contracts have no spec; their documented interface is listed here instead. */
  builtin?: {
    name: 'Stellar Asset Contract';
    functions: Fn[];
    docs: Evidence /** `name()` of the SAC, e.g. `USDC:GA5Z…`, read by simulation. */;
    asset?: string;
  };
  summary: Summary;
  powers: Power[];
  /** Set when new code is prepared. */
  prepared?: PreparedUpgrade;
  /** Empty when the code cannot change or the contract follows a CAP-85 owner. */
  proofs: UpgradeProof[];
  /** Filled when a contract has to sign: who runs that contract, and so on. */
  controllers: Controller[];
  readiness: Check[];
  standards: StandardLine[];
  evidence: Evidence[];
  notes: string[];
  /** Set when the contract is one of Keyholder's own demo fixtures. */
  fixture?: { name: string; description: string };
}

export interface Change {
  kind:
    | 'function_added'
    | 'function_removed'
    | 'privileged_added'
    | 'privileged_removed'
    | 'capability_gained'
    | 'capability_lost'
    | 'upgrade_path_added'
    | 'upgrade_path_removed'
    | 'interface_protocol'
    | 'transfer_destination_type';
  subject: string;
  detail: string;
}

export interface DiffReport {
  baseWasmHash: string;
  candidateWasmHash: string;
  added: Change[];
  removed: Change[];
  changed: Change[];
  policyViolations: string[];
}

export class KeyholderError extends Error {
  constructor(
    readonly code: 'invalid_id' | 'not_found' | 'rpc_unavailable' | 'not_wasm' | 'too_large',
    message: string,
  ) {
    super(message);
    this.name = 'KeyholderError';
  }
}
