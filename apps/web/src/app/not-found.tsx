import { ContractForm } from '@/components/contract-form';
import { Lead, PageHead } from '@/components/ui';

export default function NotFound() {
  return (
    <PageHead title="This page does not exist." full>
      <Lead>Paste a contract ID to open its report.</Lead>
      <div className="mt-10">
        <ContractForm />
      </div>
    </PageHead>
  );
}
