import { describeControl, type ContractReport } from '@keyholder/analyzer';
import { RECORDED_REPORTS } from '@/data/recorded/reports';
import { RECORDED_AT, labelFor } from './recorded';

export interface Bucket {
  key: string;
  label: string;
  count: number;
}

export interface EcosystemReport {
  title: string;
  /** The preview uses Keyholder's recorded sample; the full report (≥ 30 contracts) is generated in P7. */
  scope: 'preview_sample' | 'full';
  recordedAt: string;
  ledgerRange: [number, number];
  total: number;
  codeChange: Bucket[];
  holderControl: Bucket[];
  interfaceProtocol: Bucket[];
  rows: {
    contractId: string;
    network: ContractReport['network'];
    label: string;
    labelSource: string;
    kind: string;
    codeCanChange: ContractReport['summary']['codeCanChange'];
    changedBy: string;
    privileged: number;
    interfaceProtocol?: number;
    asOfLedger: number;
  }[];
}

function count<T extends string>(items: T[], labels: Record<T, string>): Bucket[] {
  return (Object.keys(labels) as T[]).map((k) => ({ key: k, label: labels[k], count: items.filter((x) => x === k).length }));
}

export function buildEcosystemReport(reports: ContractReport[] = RECORDED_REPORTS): EcosystemReport {
  const holderKinds = reports.map((r) => {
    const h = r.powers.find((p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner');
    if (!h) return 'none' as const;
    const t = h.control.type;
    return t === 'not_activated' ? ('unknown' as const) : t;
  });
  const protocols = [...new Set(reports.flatMap((r) => (r.code?.interfaceProtocol !== undefined ? [r.code.interfaceProtocol] : [])))].sort((a, b) => a - b);
  const ledgers = reports.map((r) => r.asOfLedger);
  return {
    title: 'State of Soroban upgrade powers — December 2026',
    scope: 'preview_sample',
    recordedAt: RECORDED_AT,
    ledgerRange: [Math.min(...ledgers), Math.max(...ledgers)],
    total: reports.length,
    codeChange: count(
      reports.map((r) => r.summary.codeCanChange),
      { yes: 'Code can be replaced', no: 'Code is fixed', fleet: 'Follows a CAP-85 fleet owner', unknown: 'Could not tell' },
    ),
    holderControl: count(holderKinds, {
      single_key: 'One key',
      multisig: 'Several keys (m of n)',
      locked: 'Locked account',
      contract: 'Another contract',
      unknown: 'Unidentified',
      none: 'No role holder found',
    }),
    interfaceProtocol: protocols.map((p) => ({
      key: String(p),
      label: `Protocol ${p}`,
      count: reports.filter((r) => r.code?.interfaceProtocol === p).length,
    })),
    rows: reports.map((r) => {
      const entry = labelFor(r.network, r.contractId);
      const h = r.powers.find((p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner');
      const fns = r.code?.functions ?? r.builtin?.functions ?? [];
      const row: EcosystemReport['rows'][number] = {
        contractId: r.contractId,
        network: r.network,
        label: entry?.label ?? r.contractId,
        labelSource: entry?.labelSource ?? '',
        kind: r.executable.kind === 'wasm' ? 'Wasm' : r.executable.kind === 'stellar_asset' ? 'SAC' : 'CAP-85 ref',
        codeCanChange: r.summary.codeCanChange,
        changedBy: h ? describeControl(h.control) : '—',
        privileged: fns.filter((f) => f.privileged).length,
        asOfLedger: r.asOfLedger,
      };
      if (r.code?.interfaceProtocol !== undefined) row.interfaceProtocol = r.code.interfaceProtocol;
      return row;
    }),
  };
}
