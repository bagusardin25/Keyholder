/**
 * Power diff: what changes if `candidate` code replaces `base` code.
 * Used by `keyholder diff` (CI exit code) and the web Diff page.
 */
import type { Capability, Change, CodeFacts, DiffReport } from './types.ts';

const WATCHED: Capability[] = [
  'replace_code',
  'switch_to_external_ref',
  'create_executable_tag',
  'deploy_contract',
  'verify_ml_dsa',
];

export interface DiffPolicy {
  /** Fail when a new privileged function appears. Default true. */
  newPrivilegedFunction: boolean;
  /** Fail when the code gains a way to change code (its own or a fleet's). Default true. */
  gainsCodeChange: boolean;
  /** Fail when an upgrade path has no reachable authorization check. Default true. */
  unguardedUpgrade: boolean;
  /** Fail when a destination input goes from MuxedAddress back to Address. Default true. */
  losesMuxedDestination: boolean;
}

export const DEFAULT_POLICY: DiffPolicy = {
  newPrivilegedFunction: true,
  gainsCodeChange: true,
  unguardedUpgrade: true,
  losesMuxedDestination: true,
};

export function diffCode(
  base: CodeFacts,
  candidate: CodeFacts,
  policy: DiffPolicy = DEFAULT_POLICY,
): DiffReport {
  const added: Change[] = [];
  const removed: Change[] = [];
  const changed: Change[] = [];
  const violations: string[] = [];

  const baseFns = new Map(base.functions.map((f) => [f.name, f]));
  const candFns = new Map(candidate.functions.map((f) => [f.name, f]));

  for (const [name, f] of candFns) {
    const before = baseFns.get(name);
    if (!before) {
      added.push({ kind: 'function_added', subject: name, detail: signature(name, f.inputs) });
      if (f.privileged) {
        added.push({ kind: 'privileged_added', subject: name, detail: f.privileged.reason });
        if (policy.newPrivilegedFunction)
          violations.push(`New privileged function ${name}(): ${f.privileged.reason}.`);
      }
    } else if (f.privileged && !before.privileged) {
      added.push({ kind: 'privileged_added', subject: name, detail: f.privileged.reason });
      if (policy.newPrivilegedFunction)
        violations.push(`${name}() became privileged: ${f.privileged.reason}.`);
    } else if (!f.privileged && before.privileged) {
      removed.push({ kind: 'privileged_removed', subject: name, detail: before.privileged.reason });
    }
  }
  for (const [name, f] of baseFns) {
    if (!candFns.has(name)) {
      removed.push({ kind: 'function_removed', subject: name, detail: signature(name, f.inputs) });
      if (f.privileged)
        removed.push({ kind: 'privileged_removed', subject: name, detail: f.privileged.reason });
    }
  }

  for (const c of WATCHED) {
    if (candidate.capabilities[c] && !base.capabilities[c]) {
      added.push({ kind: 'capability_gained', subject: c, detail: `New host capability: ${c}.` });
      if (policy.gainsCodeChange && c !== 'verify_ml_dsa' && c !== 'deploy_contract')
        violations.push(`Gains capability ${c}.`);
    }
    if (!candidate.capabilities[c] && base.capabilities[c]) {
      removed.push({ kind: 'capability_lost', subject: c, detail: `Host capability removed: ${c}.` });
    }
  }

  const key = (p: { fn: string; capability: string }) => `${p.fn}→${p.capability}`;
  const basePaths = new Set(base.upgradePaths.map(key));
  const candPaths = new Set(candidate.upgradePaths.map(key));
  for (const p of candidate.upgradePaths) {
    if (!basePaths.has(key(p)))
      added.push({
        kind: 'upgrade_path_added',
        subject: p.fn,
        detail: `${p.fn}() reaches ${p.capability} (${p.via}).`,
      });
    if (!p.authCheckReachable && policy.unguardedUpgrade)
      violations.push(`${p.fn}() reaches ${p.capability} with no reachable authorization check.`);
  }
  for (const p of base.upgradePaths) {
    if (!candPaths.has(key(p)))
      removed.push({
        kind: 'upgrade_path_removed',
        subject: p.fn,
        detail: `${p.fn}() no longer reaches ${p.capability}.`,
      });
  }

  if (base.interfaceProtocol !== candidate.interfaceProtocol) {
    changed.push({
      kind: 'interface_protocol',
      subject: 'interface protocol',
      detail: `${base.interfaceProtocol ?? '?'} → ${candidate.interfaceProtocol ?? '?'}`,
    });
  }

  for (const [name, f] of candFns) {
    const before = baseFns.get(name);
    if (!before) continue;
    for (const input of f.inputs) {
      const prev = before.inputs.find((i) => i.name === input.name);
      if (!prev || prev.type === input.type) continue;
      if (/^(to|recipient|destination|receiver)$/.test(input.name)) {
        changed.push({
          kind: 'transfer_destination_type',
          subject: `${name}(${input.name})`,
          detail: `${prev.type} → ${input.type}`,
        });
        if (policy.losesMuxedDestination && prev.type === 'muxed_address' && input.type === 'address') {
          violations.push(`${name}(${input.name}) no longer accepts muxed (M/W) destinations.`);
        }
      }
    }
  }

  return {
    baseWasmHash: base.wasmHash,
    candidateWasmHash: candidate.wasmHash,
    added,
    removed,
    changed,
    policyViolations: violations,
  };
}

function signature(name: string, inputs: { name: string; type: string }[]): string {
  return `${name}(${inputs.map((i) => `${i.name}: ${i.type}`).join(', ')})`;
}
