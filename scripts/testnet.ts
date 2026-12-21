/** Small helpers for sending transactions to Stellar testnet. Never used against mainnet. */
import { existsSync } from 'node:fs';
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  Address,
  Contract,
  hash,
  Keypair,
  Networks,
  Operation,
  rpc,
  SorobanDataBuilder,
  scValToNative,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';

export const ROOT = join(import.meta.dirname, '..');
export const WASM_DIR = join(ROOT, 'fixtures', 'wasm');
export const server = new rpc.Server('https://soroban-testnet.stellar.org');
const SECRET = 'KEYHOLDER_TESTNET_SECRET';

export interface Sent {
  hash: string;
  ledger: number;
  value: unknown;
}

export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;

/** A new account with test XLM from Friendbot. The key lives only in memory. */
export async function throwawayAccount(): Promise<Keypair> {
  const kp = Keypair.random();
  await server.fundAddress(kp.publicKey());
  return kp;
}

/** The fixtures' deployer: read from .env, or created, funded and saved there (.env is git-ignored). */
export async function deployerAccount(): Promise<Keypair> {
  const file = join(ROOT, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
  const secret = process.env[SECRET];
  if (secret) return Keypair.fromSecret(secret);
  const kp = await throwawayAccount();
  await appendFile(
    file,
    `# Testnet only, no real value. Admin of the demo fixtures.\n${SECRET}=${kp.secret()}\n`,
  );
  console.log(`Created testnet account ${kp.publicKey()} and saved its key to .env`);
  return kp;
}

/** Simulates, signs, sends and waits. Throws with the reason if any step fails. */
export async function send(
  kp: Keypair,
  op: xdr.Operation,
  prepare: (b: TransactionBuilder) => TransactionBuilder = (b) => b,
): Promise<Sent> {
  const account = await server.getAccount(kp.publicKey());
  const builder = new TransactionBuilder(account, { fee: '1000', networkPassphrase: Networks.TESTNET })
    .addOperation(op)
    .setTimeout(120);
  const tx = await server.prepareTransaction(prepare(builder).build());
  tx.sign(kp);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== 'PENDING') throw new Error(`Transaction ${sent.hash} was not accepted: ${sent.status}`);
  const done = await server.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1000 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS)
    throw new Error(`Transaction ${sent.hash} ended as ${done.status}`);
  return {
    hash: sent.hash,
    ledger: done.ledger,
    value: done.returnValue ? scValToNative(done.returnValue) : undefined,
  };
}

export async function readWasmFile(name: string): Promise<{ bytes: Buffer; hash: string }> {
  const bytes = await readFile(join(WASM_DIR, `${name}.wasm`));
  return { bytes, hash: Buffer.from(hash(bytes)).toString('hex') };
}

/** Uploads a Wasm file, or returns undefined when the network already has it. */
export async function upload(kp: Keypair, wasm: { bytes: Buffer; hash: string }): Promise<Sent | undefined> {
  const known = await server.getContractWasmByHash(wasm.hash, 'hex').then(
    () => true,
    () => false,
  );
  return known ? undefined : send(kp, Operation.uploadContractWasm({ wasm: wasm.bytes }));
}

export async function create(
  kp: Keypair,
  wasmHash: string,
  constructorArgs: xdr.ScVal[],
): Promise<Sent & { contractId: string }> {
  const op = Operation.createCustomContract({
    address: new Address(kp.publicKey()),
    wasmHash: Buffer.from(wasmHash, 'hex'),
    constructorArgs,
  });
  const sent = await send(kp, op);
  return { ...sent, contractId: String(sent.value) };
}

export const invoke = (kp: Keypair, contractId: string, fn: string, ...args: xdr.ScVal[]) =>
  send(kp, new Contract(contractId).call(fn, ...args));

/** Keeps a contract readable for about `ledgers` ledgers without anyone touching it. */
export async function extendLife(kp: Keypair, keys: xdr.LedgerKey[], ledgers: number): Promise<Sent> {
  const data = new SorobanDataBuilder().setReadOnly(keys).build();
  return send(kp, Operation.extendFootprintTtl({ extendTo: ledgers }), (b) => b.setSorobanData(data));
}

export const val = {
  address: (a: string) => new Address(a).toScVal(),
  hash: (hex: string) => xdr.ScVal.scvBytes(Buffer.from(hex, 'hex')),
  bytes32: (n: number) => xdr.ScVal.scvBytes(Buffer.alloc(32, n)),
  string: (s: string) => xdr.ScVal.scvString(s),
  u64: (n: number) => xdr.ScVal.scvU64(BigInt(n)),
};
