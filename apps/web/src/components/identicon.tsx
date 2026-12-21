/**
 * Deterministic identicon for a Stellar address: a mirrored 5×5 pattern derived
 * from the strkey, so the same key looks the same wherever it appears.
 * Contracts (C…) are rounded squares; accounts (G…/M…) are circles.
 * Decorative: the address itself is always shown as text next to it.
 */
export function Identicon({
  value,
  size = 20,
  className = '',
}: {
  value: string;
  size?: number;
  className?: string;
}) {
  const { cells, hue } = pattern(value);
  const isContract = value.startsWith('C');
  // Saturation and lightness come from the theme; the hue is the address's own.
  const fg = `hsl(${hue} var(--identicon-fg))`;
  const bg = `hsl(${hue} var(--identicon-bg))`;
  const clipId = `idc-${value.slice(0, 12)}-${isContract ? 'c' : 'a'}`;
  return (
    <svg
      viewBox="0 0 7 7"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      shapeRendering="crispEdges"
    >
      <defs>
        <clipPath id={clipId}>
          {isContract ? <rect width="7" height="7" rx="1.6" /> : <circle cx="3.5" cy="3.5" r="3.5" />}
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="7" height="7" style={{ fill: bg }} />
        {cells.map((on, i) =>
          on ? (
            <rect
              key={i}
              x={1 + (i % 5)}
              y={1 + Math.floor(i / 5)}
              width="1"
              height="1"
              style={{ fill: fg }}
            />
          ) : null,
        )}
      </g>
    </svg>
  );
}

/** FNV-1a seed + xorshift32: stable across server and client, no crypto needed. */
function pattern(value: string): { cells: boolean[]; hue: number } {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const next = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    return h;
  };
  const hue = next() % 360;
  const half: boolean[] = [];
  for (let i = 0; i < 15; i++) half.push((next() & 3) !== 0 ? (next() & 1) === 1 : false);
  // Guarantee a visible mark: at least 4 of the 15 independent cells are on.
  if (half.filter(Boolean).length < 4) [1, 6, 7, 12].forEach((i) => (half[i] = true));
  const cells: boolean[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const src = col < 3 ? col : 4 - col;
      cells.push(half[row * 3 + src] ?? false);
    }
  }
  return { cells, hue };
}
