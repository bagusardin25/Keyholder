/**
 * Who actually controls an address.
 *
 * G accounts: Soroban accepts an account's authorization only if every signature
 * comes from a signer with weight > 0 and the summed weight reaches the account's
 * MEDIUM threshold (rs-soroban-env, builtin_contracts/account_contract.rs,
 * `check_account_authentication`). So an account whose signers cannot reach that
 * threshold can never authorize anything: it is locked.
 */
import type { NetworkConfig } from './network.ts';
import { fetchHorizonAccount, type HorizonAccount } from './network.ts';
import type { Control, Signer, Thresholds } from './types.ts';

export const SOROBAN_ACCOUNT_AUTH_SOURCE =
  'https://github.com/stellar/rs-soroban-env/blob/112b5847f481773021267c94f099490ecb10df28/soroban-env-host/src/builtin_contracts/account_contract.rs#L175-L265';

export function classifyAccount(account: HorizonAccount | null): Control {
  if (!account) {
    return {
      type: 'not_activated',
      reason:
        'The account does not exist on the ledger yet, so it cannot authorize anything now. Whoever holds its secret key can activate it with a payment and then sign.',
    };
  }
  const thresholds: Thresholds = {
    low: account.thresholds.low_threshold,
    med: account.thresholds.med_threshold,
    high: account.thresholds.high_threshold,
  };
  const signers: Signer[] = account.signers.map((s) => ({ key: s.key, weight: s.weight, type: s.type }));
  const active = signers.filter((s) => s.weight > 0).sort((a, b) => b.weight - a.weight);
  const need = Math.max(thresholds.med, 1);
  const total = active.reduce((sum, s) => sum + s.weight, 0);

  if (active.length === 0) {
    return {
      type: 'locked',
      reason: 'Every signer has weight 0, so no signature can authorize this account.',
      thresholds,
      signers,
    };
  }
  if (total < need) {
    return {
      type: 'locked',
      reason: `All signers together weigh ${total}, below the medium threshold of ${thresholds.med}.`,
      thresholds,
      signers,
    };
  }
  let acc = 0;
  let required = 0;
  for (const s of active) {
    acc += s.weight;
    required++;
    if (acc >= need) break;
  }
  const nonKeySigners = active.filter((s) => s.type !== 'ed25519_public_key');
  const control: Control = {
    type: required === 1 ? 'single_key' : 'multisig',
    required,
    total: active.length,
    thresholds,
    signers,
  };
  if (required === 1) {
    control.note =
      active.length > 1
        ? `Any one of ${active.filter((s) => s.weight >= need).length} keys can act alone.`
        : 'One signature on the ledger. If that key is split off-chain (MPC or a custodian), the ledger does not show it.';
  }
  if (nonKeySigners.length)
    control.note = `${control.note ? `${control.note} ` : ''}Includes ${nonKeySigners.length} non-key signer(s) (pre-auth tx or hash-x).`;
  return control;
}

export async function resolveAccountControl(config: NetworkConfig, account: string): Promise<Control> {
  try {
    return classifyAccount(await fetchHorizonAccount(config, account));
  } catch (e) {
    return {
      type: 'unknown',
      reason: `Horizon lookup failed: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
