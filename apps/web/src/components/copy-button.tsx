'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-paper hover:text-ink"
      aria-label={done ? 'Copied' : value.length > 80 ? label : `${label} ${value}`}
      title={done ? 'Copied' : label}
    >
      {done ? (
        <Check aria-hidden="true" className="size-3.5 text-met" />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" />
      )}
    </button>
  );
}
