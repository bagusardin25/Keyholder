/** Ledger reads Keyholder needs, all through Soroban RPC `getLedgerEntries`. */
import {
  Account,
  Address,
  Contract,
  contract,
  rpc as rpcApi,
  scValToNative,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';
import type { FallbackRpc } from './network.ts';
import { addressToString } from './scval.ts';
import { type Executable, KeyholderError } from './types.ts';

export interface InstanceRead {
  executable: Executable;
  storage: xdr.ScMapEntry[];
  lastModifiedLedger: number;
  liveUntilLedger?: number;
  latestLedger: number;
}

export async function readInstance(rpc: FallbackRpc, contractId: string): Promise<InstanceRead> {
  const res = await rpc.call((s) => s.getLedgerEntries(new Contract(contractId).getFootprint()));
  const entry = res.entries[0];
  if (!entry)
    throw new KeyholderError('not_found', `No contract instance for ${contractId} on ${rpc.config.network}.`);
  const data = entry.val;
  if (data.type !== 'contractData') throw new Error('unexpected ledger entry type for contract instance');
  const val = data.contractData.val;
  if (val.type !== 'scvContractInstance') throw new Error('instance entry does not hold a contract instance');
  const inst = val.instance;
  const out: InstanceRead = {
    executable: toExecutable(inst.executable),
    storage: inst.storage ?? [],
    lastModifiedLedger: entry.lastModifiedLedgerSeq ?? 0,
    latestLedger: res.latestLedger,
  };
  if (entry.liveUntilLedgerSeq !== undefined) out.liveUntilLedger = entry.liveUntilLedgerSeq;
  return out;
}

function toExecutable(e: xdr.ContractExecutable): Executable {
  switch (e.type) {
    case 'contractExecutableWasm':
      return { kind: 'wasm', wasmHash: Buffer.from(e.wasmHash.value).toString('hex') };
    case 'contractExecutableStellarAsset':
      return { kind: 'stellar_asset' };
    case 'contractExecutableExternalRef':
      return {
        kind: 'external_ref',
        owner: addressToString(e.externalRef.executableOwner) ?? 'unknown',
        tag: e.externalRef.tag.toString(),
      };
  }
}

export async function readWasm(rpc: FallbackRpc, wasmHashHex: string): Promise<Uint8Array> {
  const code = await rpc.call((s) => s.getContractWasmByHash(wasmHashHex, 'hex'));
  return new Uint8Array(code);
}

/**
 * CAP-85: the owner stores the Wasm hash in a persistent entry keyed by
 * `SCV_EXECUTABLE_TAG(tag)`. Returns the hash, or undefined if the entry is missing.
 */
export async function readExecutableTag(
  rpc: FallbackRpc,
  owner: string,
  tag: string,
): Promise<string | undefined> {
  const key = contractDataKey(owner, xdr.ScVal.scvExecutableTag(tag), 'persistent');
  const res = await rpc.call((s) => s.getLedgerEntries(key));
  const entry = res.entries[0];
  if (entry?.val.type !== 'contractData') return undefined;
  const v = entry.val.contractData.val;
  if (v.type === 'scvBytes') return Buffer.from(v.bytes.value).toString('hex');
  return undefined;
}

export interface ProbedEntry {
  key: xdr.ScVal;
  val: xdr.ScVal;
  lastModifiedLedger: number;
}

/** Reads persistent entries for candidate keys. Missing keys are simply absent from the result. */
export async function probePersistent(
  rpc: FallbackRpc,
  contractId: string,
  keys: xdr.ScVal[],
): Promise<ProbedEntry[]> {
  if (!keys.length) return [];
  const ledgerKeys = keys.slice(0, 100).map((k) => contractDataKey(contractId, k, 'persistent'));
  const res = await rpc.call((s) => s.getLedgerEntries(...ledgerKeys));
  return res.entries.flatMap((e) =>
    e.val.type === 'contractData'
      ? [
          {
            key: e.val.contractData.key,
            val: e.val.contractData.val,
            lastModifiedLedger: e.lastModifiedLedgerSeq ?? 0,
          },
        ]
      : [],
  );
}

function contractDataKey(
  contractId: string,
  key: xdr.ScVal,
  durability: 'persistent' | 'temporary',
): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(contractId).toScAddress(),
      key,
      durability: xdr.ContractDataDurability[durability],
    }),
  );
}

export async function readNetworkProtocol(
  rpc: FallbackRpc,
): Promise<{ sequence: number; protocolVersion: number }> {
  const l = await rpc.call((s) => s.getLatestLedger());
  return { sequence: l.sequence, protocolVersion: Number(l.protocolVersion) };
}

/** Simulates a read call (e.g. a Stellar Asset Contract's `name`). No signature, no fee paid. */
export async function simulateRead(
  rpc: FallbackRpc,
  contractId: string,
  method: string,
  ...args: xdr.ScVal[]
): Promise<unknown> {
  const tx = new TransactionBuilder(new Account(contract.NULL_ACCOUNT, '0'), {
    fee: '100',
    networkPassphrase: rpc.config.passphrase,
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await rpc.call((s) => s.simulateTransaction(tx));
  if (!rpcApi.Api.isSimulationSuccess(sim) || !sim.result) return undefined;
  return scValToNative(sim.result.retval);
}
