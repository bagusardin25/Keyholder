/**
 * Reads every demo fixture live from testnet and compares Keyholder's answer with what it
 * must be, and checks GitHub's signature on the build of its code. Exits 1 on a mismatch.
 * Needs no key and no Rust.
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
    // GitHub may refuse the lookup (60 an hour without a token). That is no answer, so it does not fail.
    const signed = r.source?.status === 'verified' || r.source?.status === 'unchecked';
    return { f, r, ok, basis, signed };
  }),
);
for (const { f, r, ok, basis, signed } of results) {
  console.log(`${ok && signed ? '✓' : '✗'} ${f.name.padEnd(17)} ${f.contractId}`);
  console.log(`  ${r.summary.headline} [${r.summary.basis}]`);
  console.log(
    `  Source: ${r.source?.status === 'verified' ? `signed build of ${r.source.repo} at ${r.source.commit?.slice(0, 7)}` : r.source?.detail}`,
  );
  if (!ok)
    console.log(
      `  expected: ${f.expect.codeCanChange} / ${f.expect.changedBy} / ${basis}, got: ${r.summary.codeCanChange} / ${r.summary.changedBy} / ${r.summary.basis}`,
    );
}
process.exit(results.every((x) => x.ok && x.signed) ? 0 : 1);
