import type { Signs } from '@/components/key-glyph';
import type { Tone } from '@/lib/verdict';

/**
 * The answer for each demo contract in one plain sentence. It says the same as `expect` in
 * fixtures.ts, which `pnpm fixtures:check` compares with a live read.
 */
export const FIXTURE_ANSWERS: Record<string, { tone: Tone; sentence: string; signs: Signs }> = {
  'vault-single-key': {
    tone: 'hot',
    sentence: 'One key can rewrite it, at once.',
    signs: { kind: 'keys', required: 1, total: 1 },
  },
  'vault-timelock': {
    tone: 'mid',
    sentence: 'One key can rewrite it, but it has to wait 5 minutes.',
    signs: { kind: 'contract' },
  },
  'fleet-owner': {
    tone: 'hot',
    sentence: 'One key rewrites three vaults in one call.',
    signs: { kind: 'keys', required: 1, total: 1 },
  },
  'immutable-vault': { tone: 'off', sentence: 'Nobody can rewrite it.', signs: { kind: 'none' } },
};
