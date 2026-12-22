'use client';

import { useId } from 'react';

/** One choice of a few, as a pill whose thumb slides to the chosen option. Radio buttons underneath. */
export function Switch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const name = useId();
  const at = options.findIndex((o) => o.value === value);
  return (
    <fieldset className="switch" style={{ '--n': options.length, '--at': at } as React.CSSProperties}>
      <legend className="sr-only">{label}</legend>
      <span aria-hidden="true" className="switch-thumb" />
      {options.map((o) => (
        <label key={o.value}>
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={o.value === value}
            onChange={() => onChange(o.value)}
            className="sr-only"
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
