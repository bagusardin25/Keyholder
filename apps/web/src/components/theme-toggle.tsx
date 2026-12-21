'use client';

import { Moon, Sun } from 'lucide-react';
import { currentTheme, setTheme } from '@/lib/theme';

export function ThemeToggle() {
  return (
    <button
      type="button"
      onClick={() => setTheme(currentTheme() === 'light' ? 'dark' : 'light')}
      className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-raised hover:text-ink"
      title="Switch theme"
    >
      <Sun aria-hidden="true" className="theme-to-light size-[18px]" />
      <Moon aria-hidden="true" className="theme-to-dark size-[18px]" />
      <span className="theme-to-light sr-only">Switch to light theme</span>
      <span className="theme-to-dark sr-only">Switch to dark theme</span>
    </button>
  );
}
