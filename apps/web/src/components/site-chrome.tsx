import Link from 'next/link';
import { LedgerPulse } from './ledger-pulse';
import { NavLinks } from './nav-links';
import { ThemeToggle } from './theme-toggle';

export function KeyholderMark({ className = '' }: { className?: string }) {
  // A key bow drawn as a ledger ring with a single bit: the product's only logo element.
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <circle cx="8" cy="12" r="4.25" />
      <path d="M12.25 12H21M17.5 12v3.25M20.5 12v2.25" strokeLinecap="round" />
      <circle cx="8" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/70">
      <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-ink">
          <span className="grid size-7 place-items-center rounded-[8px] bg-accent-soft ring-1 ring-inset ring-accent/30">
            <KeyholderMark className="size-[18px] text-accent" />
          </span>
          <span className="max-[429px]:sr-only">Keyholder</span>
        </Link>
        <NavLinks />
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <LedgerPulse />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-2 px-4 py-6 text-[13px] text-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Read-only on mainnet. Facts come from Soroban RPC and Horizon, each with the ledger it was read at.
          No safety score.
        </p>
        <p className="flex gap-4">
          <Link className="link" href="/report#method">
            Method &amp; limits
          </Link>
          <span>Built for Stellar Hacks: Full Orbit</span>
        </p>
      </div>
    </footer>
  );
}
