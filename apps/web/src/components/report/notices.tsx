import type { ContractReport, PreparedUpgrade } from '@keyholder/analyzer';
import { utc } from '@/lib/format';
import type { ReportSource } from '@/lib/inspect';
import { Code, Notice } from '../ui';

/** What a reader has to know before the details: an old recording, gaps, and code that waits. */
export function Notices({
  report,
  source,
  checking,
  reason,
}: {
  report: ContractReport;
  source: ReportSource;
  checking: boolean;
  reason: string | undefined;
}) {
  const stale = source === 'recorded' && !checking;
  if (!stale && !report.notes.length && !report.prepared) return null;
  return (
    <div className="flex flex-col gap-3 py-8">
      {stale && (
        <Notice title={`Recorded on ${utc(report.fetchedAt)}`}>
          {reason} This is real analyzer output that was saved earlier. Reload to read the ledger again.
        </Notice>
      )}
      {report.notes.length > 0 && (
        <Notice tone="warn" title="What Keyholder could not read">
          <ul className="list-disc pl-5">
            {report.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Notice>
      )}
      {report.prepared && <PreparedNotice prepared={report.prepared} />}
    </div>
  );
}

/** The contract names new code in its storage that it does not run yet. */
function PreparedNotice({ prepared }: { prepared: PreparedUpgrade }) {
  return (
    <Notice tone="warn" title="New code is prepared">
      The storage of this contract names code that it does not run yet, <Code>{prepared.wasmHash}</Code>
      {prepared.notBefore !== undefined &&
        `. The time stored next to it is ${utc(new Date(prepared.notBefore * 1000).toISOString())}`}
      .
    </Notice>
  );
}
