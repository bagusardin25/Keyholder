/**
 * Reads every demo fixture live from testnet and compares Keyholder's answer with what it
 * must be. Exits 1 on a mismatch. Needs no key and no Rust.
 *
 *   pnpm fixtures:check
 */
import { inspectContract } from '@keyholder/analyzer';
import { FIXTURES } from '../apps/web/src/data/fixtures.ts';

const results = await Promise.all(
  FIXTURES.map(async (f) => {
    const r = await inspectContract(f.contractId, { network: 'testnet' });
    // An answer that a simulation should prove does not count when it was only inferred.
    const basis = f.expect.codeCanChange === 'no' ? 'bytecode' : 'simulation';
    const { codeCanChange, changedBy } = r.summary;
    const ok =
      codeCanChange === f.expect.codeCanChange &&
      changedBy === f.expect.changedBy &&
      r.summary.basis === basis;
    return { f, r, ok, basis };
  }),
);
for (const { f, r, ok, basis } of results) {
  console.log(`${ok ? '✓' : '✗'} ${f.name.padEnd(17)} ${f.contractId}`);
  console.log(`  ${r.summary.headline} [${r.summary.basis}]`);
  if (!ok)
    console.log(
      `  expected: ${f.expect.codeCanChange} / ${f.expect.changedBy} / ${basis}, got: ${r.summary.codeCanChange} / ${r.summary.changedBy} / ${r.summary.basis}`,
    );
}
process.exit(results.every((x) => x.ok) ? 0 : 1);
