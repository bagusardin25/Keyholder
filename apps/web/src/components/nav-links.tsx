'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Inspect', match: (p: string) => p === '/' || p.startsWith('/contract') },
  { href: '/report', label: 'Report', match: (p: string) => p.startsWith('/report') },
  { href: '/fixtures', label: 'Fixtures', match: (p: string) => p.startsWith('/fixtures') },
  { href: '/diff', label: 'Diff', match: (p: string) => p.startsWith('/diff') },
];

export function NavLinks() {
  const path = usePathname() ?? '/';
  return (
    <nav
      aria-label="Main"
      className="-mx-2 flex min-w-0 items-center gap-1 overflow-x-auto text-[14px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {LINKS.map((l) => {
        const active = l.match(path);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap rounded-md px-2 py-1.5 transition-colors sm:px-2.5 ${active ? 'bg-raised font-medium text-ink ring-1 ring-inset ring-line' : 'text-ink-2 hover:text-ink'}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
