import type { ContractReport } from '@keyholder/analyzer';
import { utc } from '@/lib/format';
import { Code } from '../ui';

export function EvidenceDetail({ report }: { report: ContractReport }) {
  return (
    <ul className="flex flex-col gap-2">
      {report.evidence.map((e) => (
        <li key={e.url}>
          <a className="link" href={e.url} target="_blank" rel="noreferrer">
            {e.label}
          </a>
        </li>
      ))}
      <li>
        <a className="link" href={`/api/contracts/${report.network}/${report.contractId}`}>
          This report as JSON
        </a>
      </li>
      <li className="mt-2 text-ink-2">
        Read through <Code>{report.rpcUrl}</Code> on {utc(report.fetchedAt)} with analyzer{' '}
        {report.analyzerVersion}, on protocol {report.networkProtocol}.
      </li>
    </ul>
  );
}
