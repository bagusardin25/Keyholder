import { xdr } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { preparedUpgrade, roleForKey } from '../src/powers.ts';

describe('roleForKey', () => {
  it('recognises the names contracts give to their roles', () => {
    expect(roleForKey('Admin')).toBe('admin');
    expect(roleForKey('OwnableStorageKey::Owner')).toBe('owner');
    expect(roleForKey('EmergencyManager')).toBe('guardian');
    expect(roleForKey('Token')).toBeUndefined();
  });

  it('does not give a role to someone who was only offered it', () => {
    const offered = ['PendingAdmin', 'pending_owner', 'ProposedAdmin', 'NewOwner', 'NextGovernor'];
    for (const key of [...offered, 'FutureEmergencyAdmin', 'pending_fee_admin']) {
      expect(roleForKey(key), key).toBeUndefined();
    }
    expect(roleForKey('EmergencyAdmin')).toBe('guardian');
    expect(roleForKey('RenewalAdmin')).toBe('admin');
  });
});

describe('preparedUpgrade', () => {
  const LIVE = 'aa'.repeat(32);
  const NEXT = 'bb'.repeat(32);
  const NOW = 1_800_000_000;
  const symbol = (s: string) => xdr.ScVal.scvSymbol(s);
  const hash = (hex: string) => xdr.ScVal.scvBytes(Buffer.from(hex, 'hex'));
  const u64 = (n: number) => xdr.ScVal.scvU64(BigInt(n));
  const map = (entries: Record<string, xdr.ScVal>) =>
    xdr.ScVal.scvMap(Object.entries(entries).map(([k, val]) => new xdr.ScMapEntry({ key: symbol(k), val })));

  it('reads the new code and the time it has to wait for', () => {
    const val = map({ not_before: u64(NOW + 600), proposed_at: u64(NOW - 600), wasm_hash: hash(NEXT) });
    expect(preparedUpgrade([{ key: symbol('PendingUpgrade'), val }], LIVE, NOW)).toEqual({
      wasmHash: NEXT,
      notBefore: NOW + 600,
    });
  });

  it('ignores the live code and keys that are about something else', () => {
    // An Aquarius pool: its own upgrade is done, and the two others are code for other contracts.
    const pool = { FutureWASM: LIVE, GaugeFutureWASM: NEXT, TokenFutureWASM: NEXT };
    const stored = Object.entries(pool).map(([k, h]) => ({ key: symbol(k), val: hash(h) }));
    expect(preparedUpgrade(stored, LIVE, NOW)).toBeUndefined();
    expect(preparedUpgrade([{ key: symbol('PendingUpgrade'), val: hash(LIVE) }], LIVE, NOW)).toBeUndefined();
    expect(preparedUpgrade([{ key: symbol('MerkleRoot'), val: hash(NEXT) }], LIVE, NOW)).toBeUndefined();
  });
});
