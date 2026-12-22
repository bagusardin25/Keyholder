'use client';

import { Moon, Sun } from 'lucide-react';
import { toggleTheme } from '@/lib/theme';

export function ThemeToggle({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex size-9 shrink-0 cursor-pointer items-center justify-center ${className}`}
      title="Switch theme"
    >
      <Sun aria-hidden="true" className="theme-to-light size-5" />
      <Moon aria-hidden="true" className="theme-to-dark size-5" />
      <span className="theme-to-light sr-only">Switch to light theme</span>
      <span className="theme-to-dark sr-only">Switch to dark theme</span>
    </button>
  );
}
