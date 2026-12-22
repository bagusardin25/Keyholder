/**
 * Records the reads that inspect.test.ts replays. Reads mainnet and testnet, signs nothing.
 * `pnpm record:reads k2-token` records only that one.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { xdr } from '@stellar/stellar-sdk';
import { inspectContract } from '../src/index.ts';
import { questionOf, type Read, readFile } from './replay.ts';

const READS: Record<string, Pick<Read, 'network' | 'contractId'>> = {
  'aquarius-router': {
    network: 'mainnet',
    contractId: 'CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK',
  },
  'xoxno-position-nft': {
    network: 'mainnet',
    contractId: 'CAWCSG77AY2W24QZ6ZXLHZU4UXEFHZBM6EI4A4IF7JB5CTY4XND3TI6C',
  },
  // A K2 token: its pool, a configurator and a multisig stand between it and the keys.
  'k2-token': {
    network: 'mainnet',
    contractId: 'CDTHJR27QWKAPCFTZWKP7GTX3RZO7HACVAC2KLCW2RENCMOCI35ORU5K',
  },
  // Its timelock has a role that can skip the delay.
  'chainlink-oracle': {
    network: 'mainnet',
    contractId: 'CDQBHEUGLDHMSUHG4IH33RJBUTMNCZOT4JIAQR4WZFRDZW6DR6S32ZLZ',
  },
  'vault-single-key': {
    network: 'testnet',
    contractId: 'CBZXOACG2WXJ35GDTCTEMPAWHBTH2EJOPJRMZ7CXLE4JWU7GE54HJUE2',
  },
  'vault-timelock': {
    network: 'testnet',
    contractId: 'CCQKL2MCM43AN33VXKU7RRZ4MTGKXUHSWXROWNBPKRPEQDPITCUUO5RT',
  },
  'vault-fleet': {
    network: 'testnet',
    contractId: 'CDSVBFG6ZGA23HIOBHEK5TUCOOZMFNRC7QVH26VXFIBCAC6BGZCKBQ5C',
  },
};
/** Where the code comes from has its own tests and its own recording. */
const RECORDED_HOSTS = /stellar|sorobanrpc|gateway\.fm|lightsail/;

/**
 * `getLatestLedger` returns the whole ledger, which can be megabytes. The SDK insists on parsing it, but
 * Keyholder reads only its number, so the recording keeps the ledger without its transactions.
 */
export function withoutTransactions(metadataXdr: string): string {
  const meta = xdr.LedgerCloseMeta.fromXdr(metadataXdr, 'base64');
  if (meta.type !== 'v2') throw new Error(`unexpected ledger version ${meta.type}`);
  const { txSet, txProcessing, evictedKeys } = meta.v2;
  txProcessing.length = 0;
  evictedKeys.length = 0;
  if (txSet.type === 'v1TxSet') txSet.v1TxSet.phases.length = 0;
  return meta.toXdr('base64');
}

const online = globalThis.fetch;
const only = process.argv.slice(2);
for (const [name, { network, contractId }] of Object.entries(READS)) {
  if (only.length && !only.includes(name)) continue;
  // One fixed moment, because a read builds transactions and waiting times from the clock.
  const recordedAt = Math.floor(performance.timeOrigin + performance.now());
  Date.now = () => recordedAt;
  const answers: Read['answers'] = {};
  globalThis.fetch = async (input, init) => {
    const { key, id } = await questionOf(input, init);
    const res = await online(input, init);
    if (res.ok && RECORDED_HOSTS.test(res.url)) {
      const body = (await res.clone().json()) as { result?: Record<string, unknown> };
      if (typeof body.result?.metadataXdr === 'string')
        body.result.metadataXdr = withoutTransactions(body.result.metadataXdr);
      if (id === undefined) answers[key] = body;
      else if (body.result !== undefined) answers[key] = body.result;
    }
    return res;
  };
  const report = await inspectContract(contractId, { network });
  const missed = report.notes.length || report.powers.some((p) => p.control.type === 'unknown');
  if (missed) throw new Error(`${name}: a part could not be read. Try again in a minute.`);
  const read: Read = { network, contractId, recordedAt, answers };
  await mkdir(dirname(readFile(name)), { recursive: true });
  await writeFile(readFile(name), `${JSON.stringify(read, null, 1)}\n`);
  console.log(`${name}: ${Object.keys(answers).length} answers, ${report.summary.headline}`);
}
process.exit(0);
