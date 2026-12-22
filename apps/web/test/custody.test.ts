import type { ContractReport } from '@keyholder/analyzer';
import { describe, expect, it } from 'vitest';
import { RECORDED_REPORTS } from '@/data/recorded/reports';
import { custodyPaths } from '@/lib/custody';

const find = (what: string, test: (r: ContractReport) => boolean) => {
  const r = RECORDED_REPORTS.find(test);
  if (!r) throw new Error(`No recorded report: ${what}`);
  return r;
};
const proven = find('proven, replaces the code', (r) =>
  r.proofs.some((p) => p.status === 'proven' && p.step === 'replace'),
);
const titles = (r: ContractReport) => custodyPaths(r).flatMap((p) => p.nodes.map((n) => n.title));

describe('custodyPaths', () => {
  it('leads from the upgrade function to the address that the simulation asked to sign', () => {
    const proof = proven.proofs.find((p) => p.status === 'proven' && p.step === 'replace')!;
    const path = custodyPaths(proven).find((p) => p.nodes[0]?.title === `${proof.fn}()`);
    expect(path?.nodes.map((n) => n.address)).toContain(proof.signers[0]?.address);
  });

  it('warns when the simulated call needed no signature', () => {
    const open = { ...proven, proofs: proven.proofs.map((p) => ({ ...p, status: 'anyone' as const })) };
    const node = custodyPaths(open)
      .flatMap((p) => p.nodes)
      .find((n) => n.title === 'Nobody has to sign');
    expect(node?.tone).toBe('alert');
  });

  it('does not name a holder when nothing was found', () => {
    expect(titles({ ...proven, proofs: [], powers: [] })).toContain('Not found in storage');
  });

  it('says that only the network can replace the code of an asset contract', () => {
    const asset = find('asset contract', (r) => r.executable.kind === 'stellar_asset');
    expect(titles(asset)).toContain('Only by a protocol upgrade');
  });

  it('ends at once for code that has no way to change', () => {
    const fixed = { ...proven, proofs: [], code: { ...proven.code!, upgradePaths: [] } };
    expect(titles(fixed)).toContain('No code-changing host call');
  });
});
