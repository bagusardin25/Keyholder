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
    <footer className="overflow-hidden border-t border-line bg-paper text-[16px] text-ink-2">
      <div className="pad flex flex-wrap items-center justify-between gap-x-10 gap-y-3 py-7">
        <p>Read-only. No wallet, no safety score.</p>
        <LedgerPulse />
        <p className="flex flex-wrap gap-x-8 gap-y-2">
          <Link className="link" href="/report#method">
            Method and limits
          </Link>
          <a
            className="link"
            href="https://github.com/bagusardin25/Keyholder"
            target="_blank"
            rel="noreferrer"
          >
            Source on GitHub
          </a>
          <span>Built for Stellar Hacks: Full Orbit</span>
        </p>
        <ThemeToggle className="-ml-2 sm:hidden" />
      </div>
      <Wordmark />
    </footer>
  );
}

/**
 * The name, as wide as the window, with the keyhole as its "o". The two halves close around it.
 * Decorative: the header already names the site.
 */
function Wordmark() {
  const half = (letters: string, side: 'in-left' | 'in-right') =>
    [...letters].map((letter, i) => (
      <span
        key={i}
        className={`wordmark-letter ${side}`}
        style={{ '--i': side === 'in-left' ? letters.length - 1 - i : i } as React.CSSProperties}
      >
        {letter}
      </span>
    ));
  return (
    <div aria-hidden="true" data-anim="" className="wordmark display">
      {half('Keyh', 'in-left')}
      <span className="wordmark-key in-turn [--d:450ms]">
        <KeyMark />
      </span>
      {half('lder', 'in-right')}
    </div>
  );
}
