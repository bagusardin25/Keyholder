import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1120px] px-4 py-20 sm:px-6">
      <p className="eyebrow">404</p>
      <h1 className="mt-1 font-display text-[34px] font-semibold tracking-[-0.03em]">This page does not exist</h1>
      <p className="mt-2 text-ink-2">
        Contract pages live at <span className="font-mono text-[13.5px]">/contract/mainnet/C…</span> or{' '}
        <span className="font-mono text-[13.5px]">/contract/testnet/C…</span>.
      </p>
      <Link href="/" className="link mt-4 inline-block">
        Inspect a contract
      </Link>
    </div>
  );
}
