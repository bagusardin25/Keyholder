import type { Network } from '@keyholder/analyzer';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ContractForm } from '@/components/contract-form';
import { ReportSkeleton } from '@/components/report-skeleton';
import { ReportId, ReportView } from '@/components/report-view';
import { Lead, PageHead } from '@/components/ui';
import { CONTRACT_ID_RE, ledger, shortId } from '@/lib/format';
import { errorStatus, getReport, isNetwork } from '@/lib/inspect';
import { labelFor, recordedReport } from '@/lib/recorded';
import { directoryName, recordedVerdict } from '@/lib/report';

type Params = { network: string; id: string };

const nameOf = (network: Network, id: string) =>
  labelFor(network, id)?.label ?? (network === 'mainnet' ? directoryName(id) : undefined);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { network, id } = await params;
  const label = isNetwork(network) ? nameOf(network, id) : undefined;
  return { title: label ?? `Contract ${shortId(id)}` };
}

export default async function ContractPage({ params }: { params: Promise<Params> }) {
  const { network, id } = await params;
  if (!isNetwork(network)) notFound();
  return (
    <Suspense fallback={<Recorded network={network} id={id} />}>
      <Live network={network} id={id} />
    </Suspense>
  );
}

/**
 * A live read makes a chain of calls to public endpoints and can take ten seconds. Until it is done,
 * the page shows what was recorded before, and says so: the full report, or the answer alone.
 */
function Recorded({ network, id }: { network: Network; id: string }) {
  const name = nameOf(network, id);
  const report = recordedReport(network, id);
  if (report) return <ReportView report={report} source="recorded" name={name} checking />;
  const known = network === 'mainnet' ? recordedVerdict(id, name ?? 'this contract') : undefined;
  return (
    <ReportSkeleton
      above={CONTRACT_ID_RE.test(id) && <ReportId network={network} contractId={id} />}
      recorded={known && { verdict: known.verdict, asOf: `Ledger ${ledger(known.asOfLedger)}, recorded` }}
    />
  );
}

async function Live({ network, id }: { network: Network; id: string }) {
  let result: Awaited<ReturnType<typeof getReport>>;
  try {
    result = await getReport(network, id);
  } catch (e) {
    return <ReadError network={network} id={id} error={errorStatus(e)} />;
  }
  return (
    <ReportView
      report={result.report}
      source={result.source}
      name={nameOf(network, id)}
      fallbackReason={result.fallbackReason}
      still={Boolean(recordedReport(network, id) ?? (network === 'mainnet' && directoryName(id)))}
    />
  );
}

const ERROR_TITLE: Record<string, (network: Network) => string> = {
  invalid_id: () => 'That is not a contract ID.',
  not_found: (network) => `No contract with this ID on ${network}.`,
  rpc_unavailable: () => 'The ledger could not be read just now.',
};

function ReadError({
  network,
  id,
  error,
}: {
  network: Network;
  id: string;
  error: ReturnType<typeof errorStatus>;
}) {
  const other = network === 'mainnet' ? 'testnet' : 'mainnet';
  const title = ERROR_TITLE[error.code]?.(network) ?? 'Something went wrong while reading this contract.';
  return (
    <PageHead title={title} full>
      <div role="alert">
        <Lead>
          {error.code !== 'not_found' && <span className="[overflow-wrap:anywhere]">{error.message} </span>}
          {error.code === 'not_found' && (
            <>
              It may be on the other network:{' '}
              <Link className="link" href={`/contract/${other}/${id}`}>
                look on {other}
              </Link>
              .
            </>
          )}
          {error.code === 'rpc_unavailable' &&
            'Keyholder tried every public RPC it knows. Reload in a moment.'}
        </Lead>
      </div>
      <div className="mt-10">
        <ContractForm defaultId={id} defaultNetwork={network} />
      </div>
    </PageHead>
  );
}
