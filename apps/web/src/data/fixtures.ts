/**
 * Keyholder's own demo contracts for testnet. Until `pnpm fixtures:deploy` writes
 * evidence/fixtures.json (P6), they are listed as "not deployed yet" with what each proves.
 */
export interface FixtureSpec {
  name: string;
  title: string;
  proves: string;
  expected: string;
  source: string;
  /** Wasm built locally from `source`, served from /public/fixtures. */
  wasm?: string;
  status: 'built' | 'planned';
  /** Filled in by the deploy script. */
  contractId?: string;
  txs?: { label: string; hash: string }[];
}

export const FIXTURES: FixtureSpec[] = [
  {
    name: 'vault-single-key',
    title: 'Vault, single-key admin',
    proves: 'An upgradable contract whose admin is one ordinary account.',
    expected: '1 key can replace this contract’s code at once, via upgrade().',
    source: 'contracts/vault (default build)',
    wasm: '/fixtures/vault_v1.wasm',
    status: 'built',
  },
  {
    name: 'vault-timelock',
    title: 'Vault behind a timelock',
    proves: 'The same vault, but its admin is a timelock contract (propose → wait → execute).',
    expected: 'A timelock contract (delay shown) can replace this contract’s code via upgrade().',
    source: 'contracts/timelock + contracts/vault',
    status: 'planned',
  },
  {
    name: 'fleet-owner',
    title: 'CAP-85 fleet: one owner, three instances',
    proves: 'Three contracts that store no code: they follow one owner’s executable tag (Protocol 28).',
    expected: 'Code follows CAP-85 owner …, tag "vault". One owner call changes all three.',
    source: 'contracts/fleet-owner',
    status: 'planned',
  },
  {
    name: 'immutable-vault',
    title: 'Immutable vault',
    proves: 'The vault built without upgrade(): the Wasm has no update_current_contract_wasm import.',
    expected: 'Code cannot be replaced: the bytecode has no call that changes it.',
    source: 'contracts/vault --features immutable',
    wasm: '/fixtures/vault_immutable.wasm',
    status: 'built',
  },
];
