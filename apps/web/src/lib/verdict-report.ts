import 'server-only';
import {
  approvalFunction,
  atOnceThrough,
  type ContractReport,
  chainDelay,
  formatDelay,
  mainHolder,
  proposalDelay,
  provenPaths,
  short,
} from '@keyholder/analyzer';
import { kindOf, SKIPPED } from './report';
import { sentenceFor, signsOf, toneOf, type Verdict } from './verdict';

/** How long an upgrade has to wait, in words. */
function waitingTime(report: ContractReport): string {
  const delay = proposalDelay(report.proofs);
  if (delay !== undefined) return `About ${formatDelay(delay)}`;
  if (report.controllers.some((c) => c.skipsDelay)) return SKIPPED;
  const proven = provenPaths(report.proofs);
  const timelock = proven
    .flatMap((p) => p.signers)
    .find((s) => s.control.type === 'contract' && s.control.delaySeconds !== undefined)?.control;
  const behind = timelock?.type === 'contract' ? timelock.delaySeconds : chainDelay(report.controllers);
  if (behind !== undefined) return `About ${formatDelay(behind)} (timelock)`;
  return replacedByAccounts(report) || atOnceThrough(report.proofs, report.controllers)
    ? 'None'
    : 'Not known';
}

/** True when a simulated call replaced the code right away and only accounts had to sign it. */
function replacedByAccounts(report: ContractReport): boolean {
  const proven = provenPaths(report.proofs);
  return (
    proven.length > 0 &&
    proven.every((p) => p.step === 'replace' && p.signers.every((s) => s.control.type !== 'contract'))
  );
}

/** The verdict of a full report, in the same words and colours as the map on the home page. */
export function verdictOf(report: ContractReport, name: string): Verdict {
  const proven = provenPaths(report.proofs);
  const holder = mainHolder(report);
  const { codeCanChange, changedBy, basis } = report.summary;
  const signers = proven.length
    ? proven.flatMap((p) => p.signers)
    : codeCanChange === 'no' || !holder
      ? []
      : [{ address: holder.address, control: holder.control }];
  const prepared = report.proofs.find((p) => p.status === 'proven' && p.pending)?.fn;
  const approval = proven.some((p) => p.step === 'propose') ? approvalFunction(report.code) : undefined;
  const delay = proposalDelay(report.proofs);
  const kind = kindOf({
    kind: report.executable.kind,
    codeCanChange,
    basis,
    signer: signers.map((s) => ({ address: s.address, type: s.control.type })),
    ...(approval ? { approvalFn: approval } : {}),
    ...(prepared ? { preparedFn: prepared } : {}),
    ...(delay !== undefined ? { delaySeconds: delay } : {}),
  });
  const first = signers[0]?.control;
  const fn = proven[0]?.fn ?? report.code?.upgradePaths[0]?.fn;
  return {
    tone: toneOf(kind, changedBy),
    sentence: sentenceFor(changedBy, name, replacedByAccounts(report)),
    signs: signsOf(kind, first?.type === 'multisig' || first?.type === 'single_key' ? first : undefined),
    ...(codeCanChange === 'no' ? {} : { wait: waitingTime(report) }),
    ...(fn ? { fn } : {}),
    ...(signers[0] ? { signer: short(signers[0].address) } : {}),
  };
}
