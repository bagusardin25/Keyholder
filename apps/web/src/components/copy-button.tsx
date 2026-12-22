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
      className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-75 hover:opacity-100"
      aria-label={done ? 'Copied' : value.length > 80 ? label : `${label} ${value}`}
      title={done ? 'Copied' : label}
    >
      {done ? (
        <Check aria-hidden="true" className="size-4" strokeWidth={3} />
      ) : (
        <Copy aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}
