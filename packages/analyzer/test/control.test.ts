import { describe, expect, it } from 'vitest';
import { classifyAccount } from '../src/control.ts';

const acct = (med: number, signers: [string, number][]) => ({
  thresholds: { low_threshold: 0, med_threshold: med, high_threshold: 0 },
  signers: signers.map(([key, weight]) => ({ key, weight, type: 'ed25519_public_key' })),
});

describe('classifyAccount (Soroban uses the medium threshold)', () => {
  it('treats a missing account as not activated', () => {
    expect(classifyAccount(null).type).toBe('not_activated');
  });

  it('locks an account whose only signer has weight 0', () => {
    // Same shape as the Blend v2 Fixed pool admin on mainnet.
    expect(classifyAccount(acct(0, [['GMASTER', 0]])).type).toBe('locked');
  });

  it('locks an account whose signers cannot reach the medium threshold', () => {
    const c = classifyAccount(
      acct(10, [
        ['GA', 3],
        ['GB', 3],
      ]),
    );
    expect(c.type).toBe('locked');
  });

  it('calls a default account a single key', () => {
    const c = classifyAccount(acct(0, [['GMASTER', 1]]));
    expect(c).toMatchObject({ type: 'single_key', required: 1, total: 1 });
  });

  it('counts the fewest signers needed for m-of-n', () => {
    const signers: [string, number][] = [
      ['G1', 1],
      ['G2', 1],
      ['G3', 1],
      ['G4', 1],
      ['G5', 1],
      ['G6', 1],
      ['G7', 1],
    ];
    expect(classifyAccount(acct(4, signers))).toMatchObject({ type: 'multisig', required: 4, total: 7 });
  });

  it('notices when any one of several keys can act alone', () => {
    const c = classifyAccount(
      acct(1, [
        ['G1', 1],
        ['G2', 1],
      ]),
    );
    expect(c).toMatchObject({ type: 'single_key', total: 2 });
    expect(c.type === 'single_key' && c.note).toMatch(/Any one of 2/);
  });
});
