import type { Network } from '@keyholder/analyzer';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ContractForm } from '@/components/contract-form';
import { ReportView } from '@/components/report-view';
import { Notice, Page, PageHeader } from '@/components/ui';
import { shortId } from '@/lib/format';
import { errorStatus, getReport, isNetwork } from '@/lib/inspect';
import { labelFor } from '@/lib/recorded';
import { directoryName } from '@/lib/report';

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

  const crumbs = (
    <>
      <Link href="/" className="transition-colors hover:text-ink">
        Inspect
      </Link>{' '}
      / {network} / <span className="normal-case">{shortId(id, 6, 6)}</span>
    </>
  );
  let content: React.ReactNode;
  try {
    const { report, source, fallbackReason } = await getReport(network, id);
    const label = nameOf(network, id);
    content = (
      <ReportView
        eyebrow={crumbs}
        report={report}
        source={source}
        {...(label ? { label } : {})}
        {...(fallbackReason ? { fallbackReason } : {})}
      />
    );
  } catch (e) {
    const err = errorStatus(e);
    const title =
      err.code === 'invalid_id'
        ? 'That is not a contract ID'
        : err.code === 'not_found'
          ? `No contract with this ID on ${network}`
          : err.code === 'rpc_unavailable'
            ? 'The ledger could not be read just now'
            : 'Something went wrong while reading this contract';
    content = (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={crumbs} title={title} />
        <Notice tone={err.code === 'rpc_unavailable' ? 'warn' : 'fail'} title="What happened">
          <p className="break-words">{err.message}</p>
          {err.code === 'not_found' && (
            <p className="mt-1">
              Check the network: try{' '}
              <Link
                className="link"
                href={`/contract/${network === 'mainnet' ? 'testnet' : 'mainnet'}/${id}`}
              >
                {network === 'mainnet' ? 'testnet' : 'mainnet'}
              </Link>
              .
            </p>
          )}
          {err.code === 'rpc_unavailable' && (
            <p className="mt-1">Keyholder tried every public RPC it knows. Reload in a moment.</p>
          )}
        </Notice>
        <div className="card p-5">
          <ContractForm defaultId={id} defaultNetwork={network} />
        </div>
      </div>
    );
  }

  return <Page>{content}</Page>;
}
