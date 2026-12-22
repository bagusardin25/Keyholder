import { describe, expect, it } from 'vitest';
import { kindOf } from '@/lib/report';
import { sentenceFor, toneOf, waitIn } from '@/lib/verdict';

const say = (by: string, atOnce = false) => sentenceFor(by, 'Vault', atOnce);

describe('sentenceFor', () => {
  it('turns the analyzer’s phrase into one sentence', () => {
    expect(say('1 key', true)).toBe('One key can rewrite Vault, at once.');
    expect(say('2 of 3 keys, after 3 days')).toBe('2 of 3 keys can rewrite Vault, after 3 days.');
    expect(say('nobody')).toBe('Nobody can rewrite Vault.');
    expect(say('1 key, through a timelock contract (5 min delay)')).toBe(
      'One key can rewrite Vault, through a timelock contract (5 min delay).',
    );
  });

  it('keeps every doubt that the phrase has', () => {
    expect(say('likely 1 key')).toBe('Likely one key can rewrite Vault.');
    expect(say('unknown')).toBe('Who can rewrite Vault is not known.');
    expect(say('1 key, to finish a prepared upgrade')).toBe('One key can finish an upgrade of Vault now.');
    expect(say('1 key to start, more may have to approve, after 1 day')).toBe(
      'One key can start to rewrite Vault, 1 day ahead.',
    );
  });
});

describe('kindOf and toneOf', () => {
  const key = [{ address: 'G', type: 'single_key' as const }];
  const row = { kind: 'wasm', codeCanChange: 'yes', basis: 'simulation', signer: key } as const;

  it('calls it one key at once only when that is proven and nothing has to wait', () => {
    expect(kindOf({ ...row, signer: key })).toBe('one_signature');
    expect(kindOf({ ...row, signer: key, delaySeconds: 86_400 })).toBe('one_signature_wait');
    expect(kindOf({ ...row, signer: key, basis: 'storage' })).toBe('unproven');
    expect(kindOf({ ...row, signer: key, approvalFn: 'approve' })).toBe('other');
    expect(kindOf({ ...row, signer: key, preparedFn: 'apply_upgrade' })).toBe('other');
  });

  it('gives the warning colour to one key at once, and to anyone', () => {
    expect(toneOf('one_signature', '1 key')).toBe('hot');
    expect(toneOf('other', 'anyone')).toBe('hot');
    expect(toneOf('one_signature_wait', '1 key, after 1 day')).toBe('mid');
    expect(toneOf('several', 'a locked account (no one can sign)')).toBe('off');
    expect(toneOf('fixed', 'nobody')).toBe('off');
  });

  it('reads the waiting time from the phrase', () => {
    expect(waitIn('2 of 3 keys, after 3 days')).toBe('3 days');
    expect(waitIn('1 key')).toBeUndefined();
  });
});
