import type { Metadata, Viewport } from 'next';
import { Archivo, DM_Mono, Unbounded } from 'next/font/google';
import { InlineScript } from '@/components/inline-script';
import { HoldUntilSeen } from '@/components/motion';
import { SiteFooter, SiteHeader } from '@/components/site-chrome';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

const unbounded = Unbounded({ subsets: ['latin'], variable: '--font-unbounded' });
const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo' });
const dmMono = DM_Mono({ subsets: ['latin'], weight: '400', variable: '--font-dm-mono' });

export const metadata: Metadata = {
  title: { default: 'Keyholder: who can change this Soroban contract?', template: '%s · Keyholder' },
  description:
    'Keyholder simulates an upgrade on a live Soroban contract, without signing or sending anything, and shows whose signature it takes, how many keys that is, and how long the change has to wait.',
};

export const viewport: Viewport = { themeColor: '#1c19d6', colorScheme: 'dark light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme attribute is set by the script before React runs, so the server never knows it.
    <html
      lang="en"
      className={`${unbounded.variable} ${archivo.variable} ${dmMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="min-h-dvh flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-hot focus:px-5 focus:py-2 focus:font-semibold focus:text-night"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <HoldUntilSeen />
      </body>
    </html>
  );
}
