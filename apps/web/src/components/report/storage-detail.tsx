import { type ContractReport, explorerUrl, short } from '@keyholder/analyzer';
import { ledger } from '@/lib/format';
import { Identicon } from '../identicon';
import { Code } from '../ui';

export function StorageDetail({ report }: { report: ContractReport }) {
  const refs = report.instance.references;
  return (
    <div className="split gap-y-8">
      <div>
        <h3 className="font-bold">Keys</h3>
        <ul className="mt-2">
          {report.instance.storageKeys.map((k) => (
            <li key={k}>
              <Code>{k}</Code>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-ink-2">
          Last changed at ledger {ledger(report.instance.lastModifiedLedger)}
          {report.instance.liveUntilLedger !== undefined &&
            `, live until ledger ${ledger(report.instance.liveUntilLedger)}`}
          .
        </p>
      </div>
      <div>
        <h3 className="font-bold">Other addresses in storage</h3>
        <p className="mt-1 max-w-[84ch] text-ink-2">
          {refs.length
            ? 'Their keys do not look like a role, so they are not counted as powers.'
            : 'There are none.'}
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {refs.map((r) => (
            <li key={`${r.address}|${r.foundAt}`} className="flex min-w-0 flex-wrap items-center gap-x-4">
              <Code>{r.foundAt}</Code>
              <span className="flex items-center gap-1.5 font-mono text-[16px]">
                <Identicon value={r.address} size={18} />
                <a
                  className="link"
                  href={explorerUrl(
                    report.network,
                    r.address.startsWith('G') ? 'account' : 'contract',
                    r.address,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  title={r.address}
                >
                  {short(r.address)}
                </a>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
