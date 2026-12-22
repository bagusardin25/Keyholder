/** The keyhole, Keyholder's one mark: the logo, a signature that is needed, and a dot on the map. */
const KEYHOLE =
  'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm0 5.6a3.7 3.7 0 0 1 1.75 6.96L15.2 18.6H8.8l1.45-6.04A3.7 3.7 0 0 1 12 5.6Z';
/** Contracts are square, accounts are round. */
const SQUARE_KEYHOLE =
  'M4 0h16a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Zm8 5.6a3.7 3.7 0 0 0-1.75 6.96L8.8 18.6h6.4l-1.45-6.04A3.7 3.7 0 0 0 12 5.6Z';

export function KeyMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="currentColor" fillRule="evenodd" d={KEYHOLE} />
    </svg>
  );
}

/** What has to sign: some of a set of keys, a contract, nothing, or something Keyholder could not name. */
export type Signs =
  | { kind: 'keys'; required: number; total: number }
  | { kind: 'contract' }
  | { kind: 'none' }
  | { kind: 'unknown' };

/** More keys than this are drawn as the first ones only; the sentence above always has the number. */
const MAX = 20;

/** The answer as a picture: a filled keyhole per signature that is needed, a ring per spare key. */
export function KeyRow({
  signs,
  small = false,
  still = false,
}: {
  signs: Signs;
  small?: boolean;
  /** Without the entrance: for an answer that replaces the same answer. */
  still?: boolean;
}) {
  const total = signs.kind === 'keys' ? Math.min(signs.total, MAX) : 1;
  // Share of the window width per key: [narrow screens, wide screens].
  const [narrow, wide] = total <= 1 ? [55, 25] : total <= 3 ? [27, 19] : total <= 5 ? [16, 14] : [12, 9];
  return (
    <div
      data-anim=""
      className="flex flex-wrap gap-[clamp(8px,1vw,16px)]"
      style={{ '--narrow': `${narrow}vw`, '--wide': `${wide}vw` } as React.CSSProperties}
    >
      {Array.from({ length: total }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`block h-auto ${still ? '' : 'in-turn'} ${small ? 'w-[clamp(72px,8vw,120px)]' : 'w-[clamp(38px,var(--narrow),260px)] md:w-[clamp(54px,var(--wide),340px)]'}`}
          style={{ '--i': i, '--d': '250ms' } as React.CSSProperties}
        >
          {signs.kind === 'contract' ? (
            <path fill="currentColor" fillRule="evenodd" d={SQUARE_KEYHOLE} />
          ) : signs.kind === 'keys' && i < signs.required ? (
            <path fill="currentColor" fillRule="evenodd" d={KEYHOLE} />
          ) : (
            <circle
              cx="12"
              cy="12"
              r="11.55"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.8"
              strokeDasharray={signs.kind === 'unknown' ? '2.4 2.4' : undefined}
            />
          )}
        </svg>
      ))}
    </div>
  );
}
