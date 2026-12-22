/**
 * Deploys Keyholder's demo fixtures to Stellar testnet and writes evidence/fixtures.json,
 * which the web app and `pnpm fixtures:check` read. Each run deploys a fresh set.
 * It takes about six minutes, because it waits out the timelock to execute a real upgrade.
 *
 *   pnpm fixtures:deploy
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { analyzeWasm, proveSource, type SourceProof } from '@keyholder/analyzer';
import { Address, Asset, Contract, Networks, xdr } from '@stellar/stellar-sdk';
import {
  create,
  deployerAccount,
  extendLife,
  invoke,
  ROOT,
  readWasmFile,
  type Sent,
  txUrl,
  upload,
  val,
} from './testnet.ts';

/** Short, so that the demo can show a whole propose → wait → execute cycle. */
const TIMELOCK_SECONDS = 300;
const TAG = 'vault';
/** About 115 days at 5 s per ledger. New testnet entries live only about 7 days, and expire unless someone extends them. */
const LIFE_LEDGERS = 2_000_000;

export interface DeployedFixture {
  /** The contract to inspect. */
  contractId: string;
  related: { label: string; contractId: string }[];
  txs: { label: string; hash: string }[];
}

export interface FixtureEvidence {
  network: 'testnet';
  deployedAt: string;
  deployer: string;
  wasm: Record<string, string>;
  /** Files with a signed build on GitHub, by hash. Saved, so that the website need not look them up. */
  sources: Record<string, SourceProof>;
  fixtures: Record<string, DeployedFixture>;
}

const kp = await deployerAccount();
const admin = kp.publicKey();
const xlm = Asset.native().contractId(Networks.TESTNET);
console.log(`Deployer ${admin}`);

const step = async <T extends Sent>(label: string, run: Promise<T>) => {
  const sent = await run;
  console.log(`${label.padEnd(46)} ${txUrl(sent.hash)}`);
  return { sent, tx: { label, hash: sent.hash } };
};

const names = [
  'vault_v1',
  'vault_v2',
  'vault_immutable',
  'vault_immutable_v2',
  'timelock',
  'fleet_owner',
] as const;
const wasm = Object.fromEntries(
  await Promise.all(names.map(async (n) => [n, await readWasmFile(n)] as const)),
) as Record<(typeof names)[number], { bytes: Buffer; hash: string }>;
for (const n of names) {
  const sent = await upload(kp, wasm[n]);
  console.log(`${`Wasm ${n}`.padEnd(46)} ${sent ? txUrl(sent.hash) : 'already on testnet'}`);
}

const sources: FixtureEvidence['sources'] = {};
for (const n of names) {
  const proof = await proveSource(analyzeWasm(wasm[n].bytes));
  if (proof.status === 'verified') sources[wasm[n].hash] = proof;
  else console.log(`${`Source of ${n}`.padEnd(46)} ${proof.detail}`);
}

const vaultArgs = (vaultAdmin: string) => [val.address(vaultAdmin), val.address(xlm)];

const single = await step('Deploy vault, admin = one key', create(kp, wasm.vault_v1.hash, vaultArgs(admin)));
const immutable = await step(
  'Deploy immutable vault',
  create(kp, wasm.vault_immutable.hash, vaultArgs(admin)),
);

const timelock = await step(
  'Deploy timelock',
  create(kp, wasm.timelock.hash, [val.address(admin), val.u64(TIMELOCK_SECONDS)]),
);
const locked = await step(
  'Deploy vault, admin = the timelock',
  create(kp, wasm.vault_v1.hash, vaultArgs(timelock.sent.contractId)),
);
const proposed = await step(
  'Propose v2 to the timelock',
  invoke(
    kp,
    timelock.sent.contractId,
    'propose',
    val.address(locked.sent.contractId),
    val.hash(wasm.vault_v2.hash),
  ),
);
const eta = Number(proposed.sent.value);

const owner = await step('Deploy fleet owner', create(kp, wasm.fleet_owner.hash, [val.address(admin)]));
const ownerId = owner.sent.contractId;
const published = await step(
  'Fleet owner publishes the immutable vault code',
  invoke(kp, ownerId, 'publish', val.string(TAG), val.hash(wasm.vault_immutable.hash)),
);
const fleet = [];
for (const n of [1, 2, 3]) {
  fleet.push(
    await step(
      `Deploy fleet vault ${n}`,
      invoke(
        kp,
        ownerId,
        'deploy_vault',
        val.string(TAG),
        val.bytes32(n),
        val.address(admin),
        val.address(xlm),
      ),
    ),
  );
}
const republished = await step(
  'One publish changes the code of all three',
  invoke(kp, ownerId, 'publish', val.string(TAG), val.hash(wasm.vault_immutable_v2.hash)),
);
const fleetIds = fleet.map((f) => String(f.sent.value));

const instances = [
  single.sent.contractId,
  immutable.sent.contractId,
  timelock.sent.contractId,
  locked.sent.contractId,
  ownerId,
  ...fleetIds,
];
const tagEntry = xdr.LedgerKey.contractData(
  new xdr.LedgerKeyContractData({
    contract: new Address(ownerId).toScAddress(),
    key: xdr.ScVal.scvExecutableTag(TAG),
    durability: xdr.ContractDataDurability.persistent,
  }),
);
const codes = names.map((n) =>
  xdr.LedgerKey.contractCode(
    new xdr.LedgerKeyContractCode({ hash: new xdr.Hash(Buffer.from(wasm[n].hash, 'hex')) }),
  ),
);

const fixtures: FixtureEvidence['fixtures'] = {
  'vault-single-key': { contractId: single.sent.contractId, related: [], txs: [single.tx] },
  'vault-timelock': {
    contractId: locked.sent.contractId,
    related: [{ label: 'Timelock', contractId: timelock.sent.contractId }],
    txs: [timelock.tx, locked.tx, proposed.tx],
  },
  'fleet-owner': {
    contractId: fleetIds[0]!,
    related: [
      { label: 'Fleet owner', contractId: ownerId },
      ...fleetIds.slice(1).map((contractId, i) => ({ label: `Fleet vault ${i + 2}`, contractId })),
    ],
    txs: [owner.tx, published.tx, ...fleet.map((f) => f.tx), republished.tx],
  },
  'immutable-vault': { contractId: immutable.sent.contractId, related: [], txs: [immutable.tx] },
};
const save = async () => {
  const evidence: FixtureEvidence = {
    network: 'testnet',
    deployedAt: new Date().toISOString(),
    deployer: admin,
    wasm: Object.fromEntries(names.map((n) => [n, wasm[n].hash])),
    sources,
    fixtures,
  };
  await mkdir(join(ROOT, 'evidence'), { recursive: true });
  await writeFile(join(ROOT, 'evidence', 'fixtures.json'), `${JSON.stringify(evidence, null, 2)}\n`);
};
await save(); // early, so a failure below does not lose the IDs

// Code entries are large, so each gets its own transaction: the rent of all of them exceeds the fee limit of one.
const entries = [
  [...instances.map((id) => new Contract(id).getFootprint()), tagEntry],
  ...codes.map((c) => [c]),
];
for (const [i, keys] of entries.entries())
  await step(`Extend life, part ${i + 1} of ${entries.length}`, extendLife(kp, keys, LIFE_LEDGERS));

const wait = eta + 10 - Math.floor(Date.now() / 1000);
if (wait > 0) {
  console.log(`Waiting ${wait} s for the timelock…`);
  await new Promise((r) => setTimeout(r, wait * 1000));
}
const executed = await step(
  'Execute the proposal after the delay',
  invoke(kp, timelock.sent.contractId, 'execute', val.address(locked.sent.contractId)),
);

fixtures['vault-timelock']!.txs.push(executed.tx);
await save();
console.log('Wrote evidence/fixtures.json');
process.exit(0);
