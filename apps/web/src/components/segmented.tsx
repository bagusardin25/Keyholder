'use client';

/** A small switch between a few options, used wherever one of two or three things is chosen. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className = '',
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: these are toggle buttons, not fields of a form
    <div
      role="group"
      aria-label={label}
      className={`flex shrink-0 items-center gap-0.5 rounded-[6px] bg-paper p-0.5 text-[12.5px] ring-1 ring-inset ring-line ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded-[4px] px-2 py-1 transition-colors ${active ? 'bg-raised font-medium text-ink ring-1 ring-inset ring-line-strong/60' : 'text-ink-3 hover:text-ink'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
