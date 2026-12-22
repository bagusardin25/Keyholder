import Link from 'next/link';
import { KeyMark } from './key-glyph';
import { LedgerPulse } from './ledger-pulse';
import { NavLinks } from './nav-links';
import { ThemeToggle } from './theme-toggle';

/** Lies over the first band of the page and takes its text colour (see `.site-header` in globals.css). */
export function SiteHeader() {
  return (
    <header className="site-header pad pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[76px] items-center justify-between gap-3 [&>*]:pointer-events-auto">
      <Link
        href="/"
        className="display in-left flex shrink-0 items-center gap-2.5 text-[17px] [--far:60px] sm:text-[19px]"
      >
        <KeyMark className="size-6 sm:size-[26px]" />
        <span className="max-[374px]:sr-only">Keyholder</span>
      </Link>
      <div className="in-right flex items-center gap-[clamp(14px,2.4vw,36px)] [--far:60px]">
        <NavLinks />
        {/* On a phone the menu needs the room; the switch is in the footer there. */}
        <ThemeToggle className="max-sm:hidden" />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="pad border-t border-line bg-paper py-7 text-[16px] text-ink-2">
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
        <p>Read-only. No wallet, no safety score.</p>
        <LedgerPulse />
        <p className="flex flex-wrap gap-x-8 gap-y-2">
          <Link className="link" href="/report#method">
            Method and limits
          </Link>
          <span>Built for Stellar Hacks: Full Orbit</span>
        </p>
        <ThemeToggle className="-ml-2 sm:hidden" />
      </div>
    </footer>
  );
}
