/** One plain sentence for the top of the Powers card. Facts only, no safety verdict. */
import { isEmergencyPower } from './code.ts';
import type {
  CodeFacts,
  ContractReport,
  Control,
  Controller,
  Executable,
  Power,
  ProofSigner,
  Summary,
  UpgradeProof,
} from './types.ts';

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
          if (c.delaySeconds === undefined) return 'a timelock contract';
          return c.delayLedgers === undefined
            ? `a timelock contract (${formatDelay(c.delaySeconds)} delay)`
            : `a timelock contract (delay of ${c.delayLedgers} ledgers, about ${formatDelay(c.delaySeconds)})`;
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
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (seconds % 86_400 === 0) return count(seconds / 86_400, 'day');
  if (seconds % 3_600 === 0) return count(seconds / 3_600, 'hour');
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  return `${seconds} s`;
}

/** `3 of 5 keys`, or `1 key and a custom account contract` when a call needs both. */
export function describeSigners(signers: ProofSigner[]): string {
  return [...new Set(signers.map((s) => describeControl(s.control)))].join(' and ');
}

/**
 * Proofs that name who authorizes an upgrade. A call that takes new code and replaces it wins;
 * then the call that starts an upgrade; finishing one that is already prepared comes last.
 */
export function provenPaths(proofs: UpgradeProof[]): UpgradeProof[] {
  const proven = proofs.filter((p) => p.status === 'proven');
  const direct = proven.filter((p) => p.step === 'replace' && !p.pending);
  if (direct.length) return direct;
  const started = proven.filter((p) => p.step === 'propose');
  return started.length ? started : proven;
}

const APPROVAL =
  /(approve|confirm|vote|sign)\w*(upgrade|proposal|wasm)|(upgrade|proposal)\w*(approve|confirm|vote)/;

/** A function that collects further approvals for an upgrade, so whoever starts one cannot finish it alone. */
export function approvalFunction(code: CodeFacts | undefined): string | undefined {
  return code?.functions.find((f) => APPROVAL.test(f.name))?.name;
}

/** A function that turns an emergency mode on. Some contracts, such as Aquarius, let an upgrade skip its wait then. */
export function emergencySwitch(code: CodeFacts | undefined): string | undefined {
  return code?.functions.find(
    (f) => /^(set|enable|activate|toggle)_emergency/.test(f.name) && isEmergencyPower(f),
  )?.name;
}

/** Waiting period of a proven two-step upgrade; the shortest one if there are several. */
export function proposalDelay(proofs: UpgradeProof[]): number | undefined {
  const delays = provenPaths(proofs).flatMap((p) =>
    p.step === 'propose' && p.delaySeconds !== undefined ? [p.delaySeconds] : [],
  );
  return delays.length ? Math.min(...delays) : undefined;
}

/** The holder to show first: a proven upgrade signer, else the first admin, owner or CAP-85 owner. */
export function mainHolder(report: Pick<ContractReport, 'powers' | 'proofs'>): Power | undefined {
  const signers = provenPaths(report.proofs).flatMap((p) => p.signers.map((s) => s.address));
  return (
    report.powers.find((p) => signers.includes(p.address)) ??
    report.powers.find((p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner') ??
    report.powers[0]
  );
}

const TWO_STEP =
  /^(propose|schedule|queue|commit|execute|apply|finalize)_?upgrade|upgrade_(propose|commit|execute|apply)/;

/** True when the contract splits an upgrade into its own propose and execute calls. */
export function hasTwoStepUpgrade(code: CodeFacts | undefined): boolean {
  return Boolean(code?.functions.some((f) => TWO_STEP.test(f.name)));
}

/** The steps up to the first one that is only a guess: what comes after a guess is not known either. */
export function knownSteps(controllers: Controller[]): Controller[] {
  const end = controllers.findIndex((c) => c.basis === 'storage' || c.basis === 'none');
  return end === -1 ? controllers : controllers.slice(0, end);
}

/**
 * The contracts between the change and whoever runs the last one, nearest to that end first:
 * "a multisig contract and a timelock contract (5 min delay, can be skipped)".
 */
function passage(signedBy: string, known: Controller[]): string {
  const contracts = [signedBy, ...known.slice(0, -1).map((c) => c.by)].map((what, i) => {
    if (known[i]!.skipsDelay) return what.replace(/\)$/, ', can be skipped)');
    return known[i]!.basis === 'getters' && what === 'another contract' ? 'a multisig contract' : what;
  });
  const parts = [...new Set(contracts.reverse())];
  return parts.length > 2 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join(' and ');
}

/** Waiting time enforced by a contract behind the one that signs. Steps that are only a guess do not count. */
export function chainDelay(controllers: Controller[]): number | undefined {
  const steps = knownSteps(controllers);
  const delays = steps
    .flatMap((c, i) => [
      c.delaySeconds,
      ...(steps[i + 1]?.skipsDelay
        ? []
        : c.signers.map((s) => (s.control.type === 'contract' ? s.control.delaySeconds : undefined))),
    ])
    .filter((d) => d !== undefined);
  return delays.length ? Math.max(...delays) : undefined;
}

/** True when accounts can replace the code at once through the contracts in between: every step was simulated and none waits. */
export function atOnceThrough(proofs: UpgradeProof[], controllers: Controller[]): boolean {
  const last = controllers.at(-1);
  return (
    last !== undefined &&
    controllers.every((c) => c.basis === 'simulation') &&
    last.signers.length > 0 &&
    last.signers.every((s) => s.control.type === 'single_key' || s.control.type === 'multisig') &&
    chainDelay(controllers) === undefined &&
    provenPaths(proofs).every(
      (p) =>
        p.step === 'replace' &&
        p.signers.every((s) => s.control.type !== 'contract' || s.control.delaySeconds === undefined),
    )
  );
}

export function summarize(
  executable: Executable,
  code: CodeFacts | undefined,
  powers: Power[],
  proofs: UpgradeProof[] = [],
  controllers: Controller[] = [],
): Summary {
  const holders = powers.filter(
    (p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner',
  );
  const who = [...new Set(holders.map((h) => describeControl(h.control)))].join(' or ');

  if (executable.kind === 'stellar_asset') {
    const admin = powers.find((p) => p.role === 'admin');
    return {
      codeCanChange: 'no',
      changedBy: 'the network (protocol upgrades)',
      basis: 'bytecode',
      headline:
        'Built-in Stellar Asset Contract: its code changes only with a network protocol upgrade.' +
        (admin
          ? ` Its admin, ${describeControl(admin.control)}, can mint, and (if the issuer allows) claw back or freeze balances.`
          : ''),
    };
  }
  if (executable.kind === 'external_ref') {
    const fleet = `every contract that follows CAP-85 owner ${short(executable.owner)}, tag "${executable.tag}"`;
    const signers = provenPaths(proofs);
    if (proofs.some((p) => p.status === 'anyone')) {
      return {
        codeCanChange: 'fleet',
        changedBy: 'anyone',
        basis: 'simulation',
        headline: `Anyone can replace the code of ${fleet}, including this one: in a simulation the tag was rewritten and no role holder had to sign.`,
      };
    }
    if (signers.length) {
      const by = [...new Set(signers.map((p) => describeSigners(p.signers)))].join(' or ');
      const delay = proposalDelay(proofs);
      const wait = delay === undefined ? '' : `, after waiting about ${formatDelay(delay)}`;
      return {
        codeCanChange: 'fleet',
        changedBy: `${by}, through the fleet owner${wait}`,
        basis: 'simulation',
        headline: `${by.charAt(0).toUpperCase()}${by.slice(1)} can replace the code of ${fleet}, including this one${wait}.`,
      };
    }
    const owner = holders.find((h) => h.role === 'external_ref_owner');
    return {
      codeCanChange: 'fleet',
      changedBy: owner ? `fleet owner: ${describeControl(owner.control)}` : 'the fleet owner contract',
      basis: 'bytecode',
      headline: `Code is not stored here: it follows CAP-85 owner ${short(executable.owner)}, tag "${executable.tag}". It changes for every contract on that tag when the owner rewrites it.`,
    };
  }
  if (!code) {
    return {
      codeCanChange: 'unknown',
      changedBy: 'unknown',
      basis: 'none',
      headline: 'The contract code could not be read.',
    };
  }
  const canChange = code.capabilities.replace_code || code.capabilities.switch_to_external_ref;
  if (!canChange) {
    return {
      codeCanChange: 'no',
      changedBy: 'nobody',
      basis: 'bytecode',
      headline: 'Code cannot be replaced: the bytecode has no call that changes it.',
    };
  }
  const paths = code.upgradePaths.filter((p) => p.via === 'direct');
  const fnList =
    (paths.length ? paths : code.upgradePaths).map((p) => `${p.fn}()`).join(', ') || 'an internal path';

  // Proven by simulation: no need to guess from storage names.
  const open = proofs.find((p) => p.status === 'anyone' && p.step === 'replace');
  if (open) {
    return {
      codeCanChange: 'yes',
      changedBy: 'anyone',
      basis: 'simulation',
      headline: `Code can be replaced via ${open.fn}() by anyone: in a simulation the call went through and no role holder had to sign.`,
    };
  }
  const proven = provenPaths(proofs);
  if (proven.length) {
    const signedBy = [...new Set(proven.map((p) => describeSigners(p.signers)))].join(' or ');
    const fns = [...new Set(proven.map((p) => `${p.fn}()`))].join(', ');
    const controls = proven.flatMap((p) => p.signers.map((s) => s.control));
    const base = { codeCanChange: 'yes', changedBy: signedBy, basis: 'simulation' } as const;
    const subject = signedBy.charAt(0).toUpperCase() + signedBy.slice(1);
    if (controls.every((c) => c.type === 'locked')) {
      return {
        ...base,
        headline: `Code has an upgrade path (${fns}), but it needs the signature of a locked account: no one can authorize it.`,
      };
    }
    if (proven[0]!.step === 'propose') {
      const delay = proposalDelay(proofs);
      const wait = delay === undefined ? '' : formatDelay(delay);
      const approve = approvalFunction(code);
      const ready = proofs.find((p) => p.status === 'proven' && p.pending);
      const skip = wait ? emergencySwitch(code) : undefined;
      const by = approve ? `${signedBy} to start, more may have to approve` : signedBy;
      return {
        ...base,
        changedBy: wait ? `${by}, after ${wait}` : by,
        headline: [
          `${subject} can start replacing this contract’s code via ${fns}.`,
          wait
            ? `The change then has to wait about ${wait}.`
            : 'The change is a separate step; no waiting time was found.',
          skip
            ? `The contract also has ${skip}(), which may skip that wait; the simulation does not show it.`
            : '',
          approve ? `The contract also has ${approve}(), so more signatures may be needed.` : '',
          ready
            ? `An upgrade is already prepared: ${describeSigners(ready.signers)} can finish it now via ${ready.fn}().`
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      };
    }
    if (proven.every((p) => p.pending)) {
      return {
        ...base,
        changedBy: `${signedBy}, to finish a prepared upgrade`,
        headline: `An upgrade is already prepared, and ${signedBy} can finish it now via ${fns}.`,
      };
    }
    // A contract in between may enforce its own delay, so "at once" is only said about accounts.
    if (controls.some((c) => c.type === 'contract')) {
      const steps = knownSteps(controllers);
      const known = steps.at(-1);
      const skip = steps.find((c) => c.skipsDelay);
      const guess = controllers.find((c) => c.basis === 'storage');
      // "1 key, through a timelock contract (5 min delay)"
      const by = known ? `${known.by}, through ${passage(signedBy, steps)}` : signedBy;
      const delayKnown = controls.every((c) => c.type === 'contract' && c.delaySeconds !== undefined);
      return {
        ...base,
        changedBy: guess ? `${by}, likely run by ${guess.by}` : by,
        headline: [
          `${by.charAt(0).toUpperCase()}${by.slice(1)}${known ? ',' : ''} can replace this contract’s code ${atOnceThrough(proofs, controllers) ? 'at once, ' : ''}via ${fns}.`,
          known?.basis === 'getters'
            ? `That it takes ${known.by} is what the contract itself says; the simulation cannot show a count.`
            : '',
          skip
            ? `The timelock’s delay does not hold it back: in the simulation, ${skip.fn}() replaced the code at once.`
            : '',
          known?.delaySeconds !== undefined
            ? `The change then waits about ${formatDelay(known.delaySeconds)}.`
            : '',
          guess ? `The contract behind that is likely run by ${guess.by}, which is not proven.` : '',
          controllers.at(-1)?.basis === 'none' ? 'Keyholder could not read who runs that contract.' : '',
          !controllers.length && !delayKnown ? 'Any waiting time depends on that contract.' : '',
        ]
          .filter(Boolean)
          .join(' '),
      };
    }
    return { ...base, headline: `${subject} can replace this contract’s code at once, via ${fns}.` };
  }

  const unguarded = code.upgradePaths.length > 0 && code.upgradePaths.every((p) => !p.authCheckReachable);

  if (unguarded) {
    return {
      codeCanChange: 'yes',
      changedBy: 'possibly anyone',
      basis: 'bytecode',
      headline: `Code can be replaced via ${fnList}, and no authorization check is reachable from it.`,
    };
  }
  if (!holders.length) {
    return {
      codeCanChange: 'yes',
      changedBy: 'unknown',
      basis: 'none',
      headline: `Code can be replaced via ${fnList}. Keyholder could not find who authorizes it in storage.`,
    };
  }
  if (holders.every((h) => h.control.type === 'locked')) {
    return {
      codeCanChange: 'yes',
      changedBy: who,
      basis: 'storage',
      headline: `Code has an upgrade path (${fnList}), and every role holder found in storage is a locked account. Not proven by simulation.`,
    };
  }
  return {
    codeCanChange: 'yes',
    changedBy: `likely ${who}`,
    basis: 'storage',
    headline: `Code can be replaced via ${fnList}, likely by ${who}. That is read from role names in storage; the simulation did not prove it.`,
  };
}

export function short(id: string): string {
  return id.length > 12 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id;
}
