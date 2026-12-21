import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { InlineScript } from '@/components/inline-script';
import { SiteFooter, SiteHeader } from '@/components/site-chrome';
import { PAPER, THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata: Metadata = {
  title: { default: 'Keyholder: who can change this Soroban contract?', template: '%s · Keyholder' },
  description:
    'Keyholder simulates an upgrade on a live Soroban contract, without signing or sending anything, and shows whose signature it takes, how many keys that is, and how long the change has to wait.',
};

export const viewport: Viewport = { themeColor: PAPER.dark, colorScheme: 'dark light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme attribute is set by the script before React runs, so the server never knows it.
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="min-h-dvh flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
