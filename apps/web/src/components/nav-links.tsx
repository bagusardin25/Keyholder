'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/report', label: 'Report' },
  { href: '/diff', label: 'Diff' },
  { href: '/fixtures', label: 'Fixtures' },
];

export function NavLinks() {
  const path = usePathname() ?? '/';
  return (
    <nav
      aria-label="Main"
      className="flex items-center gap-[clamp(14px,2.4vw,36px)] text-[15.5px] font-semibold sm:text-[17px]"
    >
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={path.startsWith(l.href) ? 'page' : undefined}
          className="decoration-2 underline-offset-[6px] hover:underline aria-[current=page]:underline"
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
