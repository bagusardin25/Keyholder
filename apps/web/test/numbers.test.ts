/** The README and the picture that is shared show numbers. They must be the ones in `evidence/`. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildEcosystemReport, mapData } from '@/lib/report';
import { UPGRADE_CHECK } from '@/lib/upgrade-check';
import { toneOf } from '@/lib/verdict';

const root = join(import.meta.dirname, '..', '..', '..');
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const alt = readFileSync(join(import.meta.dirname, '..', 'src', 'app', 'opengraph-image.alt.txt'), 'utf8');
const r = buildEcosystemReport();
const map = mapData();
const dots = (tone: string) =>
  map.rows.filter(([, , , answer]) => {
    const { kind, by } = map.answers[answer]!;
    return toneOf(kind, by) === tone;
  }).length;

describe('numbers in the README', () => {
  it('match the mainnet report', () => {
    expect(readme).toContain(`${r.contracts} contracts from ${r.protocols.length} projects`);
    expect(readme).toContain(`**${r.replaceable} of ${r.contracts}** contracts can be replaced`);
    expect(readme).toContain(`**${r.proven} of those ${r.replaceable}**`);
    expect(readme).toContain(`**${r.protocolsOneSignature} of the ${r.protocolsReplaceable}** projects`);
    expect(readme).toContain(`In ${r.protocolsAllWait} of those ${r.protocolsReplaceable} projects`);
  });

  it('match the check against real upgrades', () => {
    const c = UPGRADE_CHECK;
    expect(c.different).toBe(0);
    expect(c.byAccount + c.byItself + c.byContract).toBe(c.same);
    expect(readme).toContain(`all ${c.upgrades} upgrades`);
    expect(readme).toContain(`${c.contracts} contracts`);
    expect(c.runByDifferent).toBe(0);
    // The README says that these upgrades all went through one multisig.
    expect(c.runContracts).toBe(1);
    expect(readme).toContain(`**${c.runBySame} of these ${c.byContract}**`);
    for (const n of [c.byAccount, c.byItself, c.byContract, c.notProven])
      expect(readme).toContain(`- **${n}**`);
  });

  it('match the picture', () => {
    for (const text of [readme, alt]) {
      expect(text).toContain(`${r.contracts} Stellar contracts`);
      expect(text).toContain(`In ${dots('hot')} of them, one key`);
    }
  });
});

describe('the map', () => {
  it('shows every contract of the report once, in one of three groups', () => {
    expect(map.rows).toHaveLength(r.contracts);
    expect(dots('hot') + dots('mid') + dots('off')).toBe(r.contracts);
    expect(new Set(map.rows.map(([id]) => id)).size).toBe(r.contracts);
  });
});
