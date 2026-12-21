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
  'CALFCZ4TY2CLHDHNJWCZX6JKYGUPV7P3GNQ3UVABXNE5JCV2E774APUM', // 1 key, at once
  'CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK', // 2 of 3 keys, after 3 days
  'CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M', // 4 of 7 keys
  'CBOQCQTVJARKLART4MQ3GXCA5TVLBD24MIK2KIXQQHURX5AKYGWX6W7U', // 1 key, but upgrade() only schedules, 2 days ahead
  'CA526Y2NQWGWVVQ7RFFPGAZMU66PSYJ3UC2MTVAV4ZU7OM5BOPHDXUSG', // 3 of 5 keys
  'CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD', // immutable, locked admin
  'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75', // SAC with contract admin
];

export const EXAMPLES: RecordedEntry[] = EXAMPLE_ORDER.flatMap((id) => {
  const e = RECORDED_ENTRIES.find((x) => x.contractId === id);
  return e ? [e] : [];
});
