/**
 * Records real analyzer output for a few mainnet contracts. The website shows them, labelled
 * "Recorded", on the home page and when no RPC answers. Every label names where the identity comes from.
 *
 *   pnpm record
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type ContractReport, inspectContract, type Network, type SourceProof } from '@keyholder/analyzer';

interface Target {
  network: Network;
  contractId: string;
  label: string;
  labelSource: string;
}

const DIRECTORY = (id: string) =>
  `https://github.com/stellar-expert/public-directory/blob/master/accounts/${id}.json`;
const AQUARIUS = 'CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK';
const SOLVBTC = 'CBIJBDNZNF4X35BJ4FFZWCDBSCKOP5NB4PLG4SNENRMLAPYG4P5FM6VN';
const SOROSWAP = 'https://github.com/soroswap/core/blob/main/public/mainnet.contracts.json';

/** Signed builds that the mainnet report has checked already. */
const { sources } = JSON.parse(
  await readFile(join(import.meta.dirname, '..', 'evidence', 'mainnet-report.json'), 'utf8'),
) as { sources: Record<string, SourceProof> };
const known = new Map(Object.entries(sources));

const TARGETS: Target[] = [
  {
    network: 'mainnet',
    contractId: 'CALFCZ4TY2CLHDHNJWCZX6JKYGUPV7P3GNQ3UVABXNE5JCV2E774APUM',
    label: 'Upshift vault',
    labelSource: 'contractmetav0 source_repo = github:upshift-protocol/stellar-upshift-vault-contracts',
  },
  { network: 'mainnet', contractId: AQUARIUS, label: 'Aquarius router', labelSource: DIRECTORY(AQUARIUS) },
  {
    network: 'mainnet',
    contractId: 'CBOQCQTVJARKLART4MQ3GXCA5TVLBD24MIK2KIXQQHURX5AKYGWX6W7U',
    label: 'Unnamed price oracle',
    labelSource: 'exported functions = lastprice, prices, decimals (it declares no name or source)',
  },
  {
    network: 'mainnet',
    contractId: 'CA526Y2NQWGWVVQ7RFFPGAZMU66PSYJ3UC2MTVAV4ZU7OM5BOPHDXUSG',
    label: 'RedStone price feeds',
    labelSource: 'https://developers.stellar.org/docs/data/oracles/oracle-providers',
  },
  { network: 'mainnet', contractId: SOLVBTC, label: 'SolvBTC token', labelSource: DIRECTORY(SOLVBTC) },
  {
    network: 'mainnet',
    contractId: 'CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD',
    label: 'Blend v2 lending pool',
    labelSource: 'contractmetav0 source_repo = github:blend-capital/blend-contracts-v2',
  },
  {
    network: 'mainnet',
    contractId: 'CAQQR5SWBXKIGZKPBZDH3KM5GQ5GUTPKB7JAFCINLZBC5WXPJKRG3IM7',
    label: 'Blend v2 backstop',
    labelSource: 'contractmetav0 source_repo = github:blend-capital/blend-contracts-v2',
  },
  {
    network: 'mainnet',
    contractId: 'CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M',
    label: 'Reflector price oracle',
    labelSource: 'contractmetav0 source_repo = github:reflector-network/reflector-contract',
  },
  {
    network: 'mainnet',
    contractId: 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75',
    label: 'USDC (Stellar Asset Contract)',
    labelSource: 'SAC name() = USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
  },
  {
    network: 'mainnet',
    contractId: 'CB23WRDQWGSP6YPMY4UV5C4OW5CBTXKYN3XEATG7KJEZCXMJBYEHOUOV',
    label: 'KALE (Stellar Asset Contract)',
    labelSource: 'SAC name() = KALE:GBDVX4VELCDSQ54KQJYTNHXAHFLBCA77ZY2USQBM4CSHTTV7DME7KALE',
  },
  {
    network: 'mainnet',
    contractId: 'CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH',
    label: 'Soroswap router',
    labelSource: SOROSWAP,
  },
  {
    network: 'mainnet',
    contractId: 'CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2',
    label: 'Soroswap factory',
    labelSource: SOROSWAP,
  },
];

const OUT = join(import.meta.dirname, '..', 'apps', 'web', 'src', 'data', 'recorded');

export interface RecordedIndexEntry extends Target {
  file: string;
  asOfLedger: number;
  headline: string;
  codeCanChange: ContractReport['summary']['codeCanChange'];
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const index: RecordedIndexEntry[] = [];
  const record = async (t: Target, i: number) => {
    const started = Date.now();
    const report = await inspectContract(t.contractId, { network: t.network, source: { known } });
    const file = `${t.network}-${t.contractId}.json`;
    await writeFile(join(OUT, file), `${JSON.stringify(report, null, 2)}\n`);
    index[i] = {
      ...t,
      file,
      asOfLedger: report.asOfLedger,
      headline: report.summary.headline,
      codeCanChange: report.summary.codeCanChange,
    };
    console.log(
      `${t.label.padEnd(32)} ledger ${report.asOfLedger}  ${Date.now() - started} ms  ${report.summary.basis}: ${report.summary.changedBy}`,
    );
  };
  // Three at a time: quick, without hitting the public RPC rate limits.
  let next = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (next < TARGETS.length) {
        const i = next++;
        await record(TARGETS[i]!, i);
      }
    }),
  );
  await writeFile(
    join(OUT, 'index.json'),
    `${JSON.stringify({ recordedAt: new Date().toISOString(), entries: index }, null, 2)}\n`,
  );
  // Static imports so the web app bundles the recordings (no filesystem reads at runtime).
  const ts = [
    '// Generated by scripts/record-snapshots.ts. Do not edit by hand.',
    "import type { ContractReport } from '@keyholder/analyzer';",
    ...index.map((e, i) => `import r${i} from './${e.file}';`),
    '',
    'export const RECORDED_REPORTS: ContractReport[] = [',
    ...index.map((_, i) => `  r${i} as unknown as ContractReport,`),
    '];',
    '',
  ].join('\n');
  await writeFile(join(OUT, 'reports.ts'), ts);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
