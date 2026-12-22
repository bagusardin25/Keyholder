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

export const RECORDED_ENTRIES = index.entries as RecordedEntry[];

export function recordedReport(network: Network, contractId: string): ContractReport | undefined {
  return RECORDED_REPORTS.find((r) => r.network === network && r.contractId === contractId);
}

export function labelFor(network: Network, contractId: string): RecordedEntry | undefined {
  return RECORDED_ENTRIES.find((e) => e.network === network && e.contractId === contractId);
}
