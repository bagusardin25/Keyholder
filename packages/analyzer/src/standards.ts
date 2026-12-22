/**
 * Maps what the ledger shows to the Stellar DeFi security standards post (SDF, 2026).
 * Each line uses our own wording plus a short attributed fragment. No overall score.
 */
import { isEmergencyPower } from './code.ts';
import {
  approvalFunction,
  atOnceThrough,
  emergencySwitch,
  formatDelay,
  hasTwoStepUpgrade,
  knownSteps,
  proposalDelay,
  provenPaths,
} from './summary.ts';
import type {
  CodeFacts,
  Control,
  Controller,
  Evidence,
  Executable,
  Fn,
  Power,
  SourceProof,
  StandardLine,
  UpgradeProof,
} from './types.ts';

export const SDF_STANDARDS_URL =
  'https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices';
const SDF: Evidence = { label: 'SDF: Stellar DeFi security standards', url: SDF_STANDARDS_URL };

export function standardsChecklist(args: {
  executable: Executable;
  code?: CodeFacts;
  /** Spec functions, or the built-in interface for a Stellar Asset Contract. */
  functions: Fn[];
  powers: Power[];
  proofs?: UpgradeProof[];
  controllers?: Controller[];
  source?: SourceProof | undefined;
}): StandardLine[] {
  const { executable, code, functions, powers, proofs = [], controllers = [], source } = args;
  const upgradable =
    executable.kind === 'external_ref' ||
    Boolean(code && (code.capabilities.replace_code || code.capabilities.switch_to_external_ref));
  const privileged = functions.filter((f) => f.privileged);
  const holders = powers.filter((p) =>
    ['admin', 'owner', 'external_ref_owner', 'guardian', 'upgrade_signer'].includes(p.role),
  );
  const controls = holders.map((p) => p.control);
  const isSac = executable.kind === 'stellar_asset';
  // Who can replace the code: proven signers when a simulation named them, else every role holder.
  const proven = provenPaths(proofs).flatMap((p) => p.signers.map((s) => s.control));
  const upgraders = proven.length ? proven : controls;
  // Who runs a contract that has to sign, as far as a simulation proved it.
  const steps = knownSteps(controllers);
  const behind = steps.flatMap((c) => c.signers.map((s) => s.control));
  const selfReported = steps.find((c) => c.basis === 'getters');
  const skipped = steps.find((c) => c.skipsDelay)?.fn;
  const isTimelock = (c: Control) => c.type === 'contract' && c.contractKind === 'timelock';
  const bypass = [...controls, ...upgraders, ...behind].map(bypassOf).find((fn) => fn !== undefined);
  // Everyone with a role, once: one address can hold several.
  const roleHolders = new Map(powers.map((p) => [p.address, p.control]));
  const approve = approvalFunction(code);
  const openToAnyone = proofs.some((p) => p.status === 'anyone' && p.step === 'replace');
  const allLocked = controls.length > 0 && controls.every((c) => c.type === 'locked');

  const lines: StandardLine[] = [];

  // 1. Privileged roles are identifiable.
  lines.push(
    line(
      'roles-visible',
      'Every privileged role can be identified on the ledger, with who holds it.',
      'Public documentation of every privileged role',
      'Governance and upgrade controls',
      privileged.length === 0 && roleHolders.size === 0 && !isSac
        ? ['met', 'No privileged functions or role holders were found.']
        : roleHolders.size && [...roleHolders.values()].every((c) => c.type !== 'unknown')
          ? ['met', `Found ${roleHolders.size} role holder(s) and resolved how each is controlled.`]
          : roleHolders.size
            ? ['unknown', 'Some role holders were found, but not all of their controls could be resolved.']
            : [
                'unknown',
                `${privileged.length} privileged function(s) found, but no role holder in instance storage or the probed persistent keys.`,
              ],
    ),
  );

  // 2. Upgrade path is known and constrained.
  lines.push(
    line(
      'upgrade-path',
      'Any path that can replace the contract logic is known and constrained.',
      'an upgrade path that can replace the contract logic',
      'Governance and upgrade controls',
      isSac
        ? ['met', 'Built-in contract: code changes only through a network protocol upgrade.']
        : !upgradable
          ? ['met', 'The bytecode has no call that replaces its code.']
          : openToAnyone
            ? ['not_met', 'In a simulation the code was replaced and no role holder had to sign.']
            : approve && provenPaths(proofs).some((p) => p.step === 'propose')
              ? [
                  'unknown',
                  `Starting an upgrade was proven, but the contract also has ${approve}(). Keyholder does not read how many approvals it needs.`,
                ]
              : skipped && selfReported
                ? [
                    'unknown',
                    `${provenBypass(skipped)} The contract that can call it reports ${selfReported.by} itself.`,
                  ]
                : (strongest(upgraders, proven.length > 0) ??
                  (behind.some(isTimelock) && !bypass
                    ? ['met', 'Proven by simulation: changes go through a timelock contract.']
                    : strongest(behind, true)) ??
                  (selfReported
                    ? [
                        'unknown',
                        `The contract that has to sign reports ${selfReported.by} itself. Keyholder did not check that.`,
                      ]
                    : ['unknown', 'The code can change, but who authorizes it was not found.'])),
    ),
  );

  // 3. Multisig with meaningful thresholds.
  const accountControls = controls.filter((c) => c.type === 'single_key' || c.type === 'multisig');
  lines.push(
    line(
      'multisig',
      'Admin keys use multisig with meaningful thresholds.',
      'Multisig with meaningful thresholds',
      'Governance and upgrade controls',
      allLocked
        ? ['n/a', 'The role holder is a locked account: no one can sign for it.']
        : accountControls.some((c) => c.type === 'single_key')
          ? ['not_met', 'At least one role holder is an account that a single key can sign for.']
          : accountControls.length
            ? [
                'met',
                `Role-holder accounts need ${accountControls.map((c) => (c.type === 'multisig' ? `${c.required} of ${c.total}` : '')).join(', ')} signers. Signer location cannot be read from the ledger.`,
              ]
            : controls.some((c) => c.type === 'contract')
              ? behind.some((c) => c.type === 'single_key')
                ? ['not_met', 'Proven by simulation: a single key runs the contract that has to sign.']
                : behind.some((c) => c.type === 'multisig')
                  ? [
                      'met',
                      'Proven by simulation: an account that needs several signers runs the contract that has to sign.',
                    ]
                  : [
                      'unknown',
                      selfReported
                        ? `The contract that has to sign reports ${selfReported.by} itself. Keyholder did not check that.`
                        : 'Roles are held by contracts, and which accounts run them was not proven.',
                    ]
              : ['n/a', 'No role holder is a signing account.'],
    ),
  );

  // 4. Timelock on non-urgent privileged changes.
  const hasTimelock = [...controls, ...proven].some(isTimelock);
  const direct = controls.some((c) => c.type === 'single_key' || c.type === 'multisig');
  const delay = proposalDelay(proofs);
  const immediate =
    atOnceThrough(proofs, controllers) ||
    provenPaths(proofs).some(
      (p) =>
        p.step === 'replace' &&
        p.signers.every((s) => s.control.type === 'single_key' || s.control.type === 'multisig'),
    );
  const skip = emergencySwitch(code);
  const ownQueue =
    hasTwoStepUpgrade(code) || functions.some((f) => /^(queue|schedule|propose|commit)_/.test(f.name));
  lines.push(
    line(
      'timelock',
      'Non-urgent privileged changes go through a timelock.',
      'Timelocks on non-urgent privileged changes',
      'Governance and upgrade controls',
      skipped
        ? ['not_met', provenBypass(skipped)]
        : bypass
          ? ['unknown', mayBypass(bypass)]
          : hasTimelock
            ? ['met', 'A role is held by a timelock contract.']
            : behind.some(isTimelock)
              ? ['met', 'Proven by simulation: a timelock contract runs the contract that has to sign.']
              : delay !== undefined
                ? [
                    'met',
                    `Proven by simulation: starting an upgrade does not change the code and stores a time about ${formatDelay(delay)} ahead. ${skip ? `${skip}() may skip that wait` : 'The contract may have ways to change or skip that wait'}, and other privileged changes are not checked.`,
                  ]
                : immediate
                  ? [
                      'not_met',
                      'Proven by simulation: the code was replaced in the same call, with no waiting time.',
                    ]
                  : allLocked
                    ? ['n/a', 'The role holder is locked, so no privileged change can be made.']
                    : direct && (upgradable || ownQueue)
                      ? [
                          'unknown',
                          upgradable
                            ? 'A role holder is an account, but the simulation did not show whether an upgrade has to wait.'
                            : 'The contract has its own queue or propose functions. Keyholder does not read how long they wait.',
                        ]
                      : direct && privileged.length
                        ? [
                            'not_met',
                            'A role holder is an account that can act directly, with no timelock contract in between.',
                          ]
                        : !upgradable && privileged.length === 0
                          ? ['n/a', 'No privileged changes to delay.']
                          : ['unknown', 'No timelock found; the role holder could not be classified.'],
    ),
  );

  // 5. Emergency powers are listed and scoped.
  const emergency = functions.filter((f) => isEmergencyPower(f) || f.name === 'set_authorized');
  lines.push(
    line(
      'emergency-powers',
      'Emergency powers are listed, with who can use them.',
      'Document what emergency powers exist, who can invoke them',
      'Governance and upgrade controls',
      emergency.length === 0
        ? ['n/a', 'No pause, freeze or halt function found.']
        : roleHolders.size
          ? [
              'met',
              `Emergency functions: ${emergency.map((f) => f.name).join(', ')}. Role holders listed above.`,
            ]
          : [
              'unknown',
              `Emergency functions: ${emergency.map((f) => f.name).join(', ')}, but no holder found.`,
            ],
    ),
  );

  // 6. Audit-to-deployment parity.
  lines.push(
    line(
      'audit-parity',
      'The code running on-chain is the code that was audited.',
      'Audit-to-deployment parity',
      'Security audits that actually mean something',
      isSac
        ? ['n/a', 'Built-in contract.']
        : [
            'unknown',
            source?.status === 'verified'
              ? `The running code was built from ${source.repo} at commit ${source.commit?.slice(0, 7)}, which a signed build proves. Compare that commit with the one in the audit report; Keyholder does not read audits.`
              : 'No signed build ties the running code to a commit, so it cannot be compared with an audited version.',
          ],
    ),
  );
  return lines;
}

function line(
  id: string,
  requirement: string,
  quote: string,
  sourceHeading: string,
  [status, because]: [StandardLine['status'], string],
): StandardLine {
  return { id, requirement, quote, sourceHeading, status, because, evidence: [SDF] };
}

const bypassOf = (c: Control) => (c.type === 'contract' ? c.bypassFn : undefined);
const mayBypass = (fn: string) =>
  `Changes go through a timelock contract, but it also has ${fn}(), which may skip the delay. Keyholder could not prove who can call it.`;
const provenBypass = (fn: string) =>
  `Proven by simulation: ${fn}() on the timelock contract replaced the code at once, without the delay.`;

/** Upgrade-path verdict. Without proof, a single key among the role holders may not be the one that upgrades. */
function strongest(controls: Control[], proven: boolean): [StandardLine['status'], string] | undefined {
  if (!controls.length) return undefined;
  if (controls.some((c) => c.type === 'single_key')) {
    return proven
      ? ['not_met', 'Proven by simulation: a single key can authorize a code change.']
      : [
          'unknown',
          'The code can change and a role holder is a single key, but the simulation did not prove that this holder can upgrade.',
        ];
  }
  if (controls.every((c) => c.type === 'locked'))
    return ['met', 'The upgrade function exists, but the admin account is locked.'];
  const bypass = controls.map(bypassOf).find((fn) => fn !== undefined);
  if (bypass) return ['unknown', mayBypass(bypass)];
  if (controls.some((c) => c.type === 'contract' && c.contractKind === 'timelock'))
    return ['met', 'Changes go through a timelock contract.'];
  if (controls.some((c) => c.type === 'multisig'))
    return [
      'met',
      proven ? 'Proven by simulation: a code change needs several signers.' : 'Changes need several signers.',
    ];
  return undefined;
}
