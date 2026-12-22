import type { FixtureLabel, SourceProof } from '@keyholder/analyzer';
import evidence from '../../../../evidence/fixtures.json';

/**
 * Keyholder's own demo contracts on Stellar testnet. IDs and transactions come from
 * evidence/fixtures.json, which `pnpm fixtures:deploy` writes. `pnpm fixtures:check`
 * reads each one live and compares the answer with `expect`.
 */
export interface FixtureSpec {
  name: string;
  title: string;
  proves: string;
  /** What the report must answer. */
  expect: { codeCanChange: 'yes' | 'no' | 'fleet'; changedBy: string };
  source: string;
  /** Wasm served from /public/fixtures, for the Diff sample. */
  wasm?: string;
}

export interface Fixture extends FixtureSpec {
  contractId: string;
  related: { label: string; contractId: string }[];
  txs: { label: string; hash: string }[];
}

const SPECS: FixtureSpec[] = [
  {
    name: 'vault-single-key',
    title: 'Vault, single-key admin',
    proves: 'An upgradable contract whose admin is one ordinary account.',
    expect: { codeCanChange: 'yes', changedBy: '1 key' },
    source: 'contracts/vault',
    wasm: '/fixtures/vault_v1.wasm',
  },
  {
    name: 'vault-timelock',
    title: 'Vault behind a timelock',
    proves:
      'The same vault, but its admin is a timelock contract. Its transactions show a real cycle: propose, wait, execute.',
    expect: { codeCanChange: 'yes', changedBy: '1 key, through a timelock contract (5 min delay)' },
    source: 'contracts/timelock + contracts/vault',
  },
  {
    name: 'fleet-owner',
    title: 'CAP-85 fleet: one owner, three vaults',
    proves:
      'Three vaults that store no code and have no upgrade function. One call on their owner still changed the code of all three (Protocol 28).',
    expect: { codeCanChange: 'fleet', changedBy: '1 key, through the fleet owner' },
    source: 'contracts/fleet-owner + contracts/vault --no-default-features',
  },
  {
    name: 'immutable-vault',
    title: 'Immutable vault',
    proves: 'The vault built without upgrade(): the Wasm has no call that could replace its code.',
    expect: { codeCanChange: 'no', changedBy: 'nobody' },
    source: 'contracts/vault --no-default-features',
    wasm: '/fixtures/vault_immutable.wasm',
  },
];

type Deployed = Pick<Fixture, 'contractId' | 'related' | 'txs'>;
const DEPLOYED = evidence.fixtures as Record<string, Deployed>;

export const FIXTURES_DEPLOYED_AT: string = evidence.deployedAt;
/** Signed builds of the demo contracts, by Wasm hash. */
export const FIXTURE_SOURCES = evidence.sources as Record<string, SourceProof>;
export const FIXTURES: Fixture[] = SPECS.map((s) => {
  const d = DEPLOYED[s.name];
  if (!d) throw new Error(`evidence/fixtures.json has no "${s.name}". Run pnpm fixtures:deploy.`);
  return { ...s, ...d };
});

/** Labels for reports of our own contracts, including the timelock, the fleet owner and the other fleet vaults. */
export const FIXTURE_LABELS: FixtureLabel[] = FIXTURES.flatMap((f) => [
  { contractId: f.contractId, name: f.title, description: f.proves },
  ...f.related.map((r) => ({ contractId: r.contractId, name: r.label, description: f.title })),
]);
