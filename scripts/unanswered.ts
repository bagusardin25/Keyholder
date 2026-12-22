import type { ContractReport } from '@keyholder/analyzer';

/** Reports hold the signers of every step; a lookup of one of them can fail on its own. */
const controlsOf = (r: ContractReport) =>
  [...r.powers, ...r.proofs.flatMap((p) => p.signers), ...r.controllers.flatMap((c) => c.signers)].map(
    ({ address, control }) => ({ address, control }),
  );

/**
 * What a busy public endpoint left unanswered in a report, or nothing. A lookup that failed is not an
 * answer: scripts that read many contracts read such a contract again instead of writing "unknown".
 */
export function unanswered(r: ContractReport): { reason: string; addresses: string[] } | undefined {
  const failed = controlsOf(r).filter(
    ({ control: c }) => c.type === 'unknown' && /failed|Could not read/.test(c.reason),
  );
  const note = r.notes.find((n) => /could not be (simulated|read)/.test(n));
  if (!note && !failed.length) return undefined;
  return { reason: note ?? 'a signer could not be read', addresses: failed.map((f) => f.address) };
}
