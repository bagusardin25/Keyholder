/** One plain sentence for the top of the Powers card. Facts only, no safety verdict. */
import type { CodeFacts, Control, Executable, Power, Summary } from './types.ts';

export function describeControl(c: Control): string {
  switch (c.type) {
    case 'single_key':
      return c.total > 1 ? `any 1 of ${c.total} keys` : '1 key';
    case 'multisig':
      return `${c.required} of ${c.total} keys`;
    case 'locked':
      return 'a locked account (no one can sign)';
    case 'not_activated':
      return 'an account that is not activated yet';
    case 'contract':
      switch (c.contractKind) {
        case 'timelock':
          return c.delaySeconds !== undefined ? `a timelock contract (${formatDelay(c.delaySeconds)} delay)` : 'a timelock contract';
        case 'custom_account':
          return 'a custom account contract';
        case 'multisig':
          return 'a multisig contract';
        case 'fleet_owner':
          return 'a fleet owner contract';
        case 'stellar_asset':
          return 'a Stellar Asset Contract';
        default:
          return 'another contract';
      }
    case 'unknown':
      return 'an unidentified holder';
  }
}

export function formatDelay(seconds: number): string {
  if (seconds % 86_400 === 0) return `${seconds / 86_400} d`;
  if (seconds % 3_600 === 0) return `${seconds / 3_600} h`;
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  return `${seconds} s`;
}

const TWO_STEP = /^(propose|schedule|queue|commit|execute|apply|finalize)_?upgrade|upgrade_(propose|commit|execute|apply)/;

export function summarize(executable: Executable, code: CodeFacts | undefined, powers: Power[]): Summary {
  const holders = powers.filter((p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner');
  const who = [...new Set(holders.map((h) => describeControl(h.control)))].join(' or ');

  if (executable.kind === 'stellar_asset') {
    const admin = powers.find((p) => p.role === 'admin');
    return {
      codeCanChange: 'no',
      changedBy: 'the network (protocol upgrades)',
      headline:
        'Built-in Stellar Asset Contract: its code changes only with a network protocol upgrade.' +
        (admin ? ` Its admin, ${describeControl(admin.control)}, can mint, and (if the issuer allows) claw back or freeze balances.` : ''),
    };
  }
  if (executable.kind === 'external_ref') {
    const owner = holders.find((h) => h.role === 'external_ref_owner');
    return {
      codeCanChange: 'fleet',
      changedBy: owner ? `fleet owner: ${describeControl(owner.control)}` : 'the fleet owner contract',
      headline: `Code is not stored here: it follows CAP-85 owner ${short(executable.owner)}, tag "${executable.tag}". It changes for every contract on that tag when the owner rewrites it.`,
    };
  }
  if (!code) {
    return { codeCanChange: 'unknown', changedBy: 'unknown', headline: 'The contract code could not be read.' };
  }
  const canChange = code.capabilities.replace_code || code.capabilities.switch_to_external_ref;
  if (!canChange) {
    return {
      codeCanChange: 'no',
      changedBy: 'nobody',
      headline: 'Code cannot be replaced: the bytecode has no call that changes it.',
    };
  }
  const paths = code.upgradePaths.filter((p) => p.via === 'direct');
  const fnList = (paths.length ? paths : code.upgradePaths).map((p) => `${p.fn}()`).join(', ') || 'an internal path';
  const twoStep = code.functions.some((f) => TWO_STEP.test(f.name));
  const unguarded = code.upgradePaths.length > 0 && code.upgradePaths.every((p) => !p.authCheckReachable);

  if (unguarded) {
    return {
      codeCanChange: 'yes',
      changedBy: 'possibly anyone',
      headline: `Code can be replaced via ${fnList}, and no authorization check is reachable from it.`,
    };
  }
  if (!holders.length) {
    return {
      codeCanChange: 'yes',
      changedBy: 'unknown',
      headline: `Code can be replaced via ${fnList}. Keyholder could not find who authorizes it in storage.`,
    };
  }
  if (holders.every((h) => h.control.type === 'locked')) {
    return {
      codeCanChange: 'yes',
      changedBy: who,
      headline: `Code has an upgrade path (${fnList}), but its admin is a locked account: no one can authorize it.`,
    };
  }
  const delay = holders.some((h) => h.control.type === 'contract' && h.control.contractKind === 'timelock');
  return {
    codeCanChange: 'yes',
    changedBy: who,
    headline: `Code can be replaced via ${fnList} by ${who}${delay ? '' : twoStep ? ' (the contract has its own propose/execute steps)' : ', with no timelock found'}.`,
  };
}

export function short(id: string): string {
  return id.length > 12 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id;
}
