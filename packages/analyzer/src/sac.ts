/**
 * The Stellar Asset Contract is built into the network, so it has no Wasm spec to read.
 * These are its admin and transfer functions as documented by SDF.
 */
import type { Evidence, Fn } from './types.ts';

export const SAC_DOCS: Evidence = {
  label: 'Stellar Asset Contract (developers.stellar.org)',
  url: 'https://developers.stellar.org/docs/tokens/stellar-asset-contract',
};

const fn = (name: string, inputs: [string, string][], reason?: string): Fn => {
  const f: Fn = {
    name,
    inputs: inputs.map(([n, type]) => ({ name: n, type })),
    outputs: [],
    reaches: [],
    mayReach: [],
  };
  if (reason) f.privileged = { reason };
  return f;
};

export const SAC_FUNCTIONS: Fn[] = [
  fn('set_admin', [['new_admin', 'address']], 'changes who holds the asset admin role'),
  fn(
    'mint',
    [
      ['to', 'address'],
      ['amount', 'i128'],
    ],
    'creates new units of the asset',
  ),
  fn(
    'clawback',
    [
      ['from', 'address'],
      ['amount', 'i128'],
    ],
    'removes balance from a holder (needs clawback enabled on the issuer)',
  ),
  fn(
    'set_authorized',
    [
      ['id', 'address'],
      ['authorize', 'bool'],
    ],
    'freezes or unfreezes a holder (needs revocable/required auth on the issuer)',
  ),
  fn('transfer', [
    ['from', 'address'],
    ['to', 'muxed_address'],
    ['amount', 'i128'],
  ]),
  fn('transfer_from', [
    ['spender', 'address'],
    ['from', 'address'],
    ['to', 'address'],
    ['amount', 'i128'],
  ]),
  fn('burn', [
    ['from', 'address'],
    ['amount', 'i128'],
  ]),
];
