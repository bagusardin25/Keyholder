import type { ContractReport, Network } from '@keyholder/analyzer';
import index from '@/data/recorded/index.json';
import { RECORDED_REPORTS } from '@/data/recorded/reports';

export interface RecordedEntry {
  network: Network;
  contractId: string;
  label: string;
  labelSource: string;
  asOfLedger: number;
  headline: string;
  codeCanChange: ContractReport['summary']['codeCanChange'];
}

export const RECORDED_AT: string = index.recordedAt;
export const RECORDED_ENTRIES = index.entries as RecordedEntry[];

export function recordedReport(network: Network, contractId: string): ContractReport | undefined {
  return RECORDED_REPORTS.find((r) => r.network === network && r.contractId === contractId);
}

export function labelFor(network: Network, contractId: string): RecordedEntry | undefined {
  return RECORDED_ENTRIES.find((e) => e.network === network && e.contractId === contractId);
}

/** Order used for the "Try a real contract" chips: the most telling contrast first. */
export const EXAMPLE_ORDER = [
  'CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M', // upgradable, 4-of-7 multisig
  'CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD', // immutable, locked admin
  'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75', // SAC with contract admin
  'CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH', // immutable router
  'CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2', // immutable factory, single-key fee setter
  'CB23WRDQWGSP6YPMY4UV5C4OW5CBTXKYN3XEATG7KJEZCXMJBYEHOUOV', // SAC with custom-account admin
  'CAQQR5SWBXKIGZKPBZDH3KM5GQ5GUTPKB7JAFCINLZBC5WXPJKRG3IM7', // immutable backstop
];

export const EXAMPLES: RecordedEntry[] = EXAMPLE_ORDER.flatMap((id) => {
  const e = RECORDED_ENTRIES.find((x) => x.contractId === id);
  return e ? [e] : [];
});
