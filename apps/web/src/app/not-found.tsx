import { ContractForm } from '@/components/contract-form';
import { Code, Page, PageHeader } from '@/components/ui';

export default function NotFound() {
  return (
    <Page>
      <PageHeader eyebrow="404" title="This page does not exist">
        Contract pages live at <Code>/contract/mainnet/C…</Code> or <Code>/contract/testnet/C…</Code>. Paste
        an ID to open one.
      </PageHeader>
      <div className="card mt-6 p-5">
        <ContractForm />
      </div>
    </Page>
  );
}
