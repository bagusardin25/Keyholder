const C = 240;
const R_INNER = 62;
const R_MID = 132;
const R_OUTER = 200;

/**
 * Hero motif: the key at the centre, its signers in orbit.
 * Gold signers are the ones needed to replace the code (`required` of `total`),
 * drawn from the example report's real signer set; spokes are custody lines.
 * Decorative for assistive tech: the same facts are in the caption and the report.
 */
export function OrbitKeys({
  required,
  total,
  className = 'h-auto w-full',
}: {
  required: number;
  total: number;
  className?: string;
}) {
  const n = Math.max(total, 1);
  const dots = Array.from({ length: n }, (_, i) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180);
    return { x: C + R_OUTER * Math.cos(a), y: C + R_OUTER * Math.sin(a), on: i < required };
  });
  const mid = [35, 215].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return { x: C + R_MID * Math.cos(a), y: C + R_MID * Math.sin(a) };
  });
  const spin = { transformBox: 'view-box', transformOrigin: '50% 50%' } as const;

  return (
    <svg viewBox="0 0 480 480" aria-hidden="true" className={`overflow-visible ${className}`}>
      <defs>
        <radialGradient id="orbit-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx={C} cy={C} r={120} fill="url(#orbit-core)" />
      <circle cx={C} cy={C} r={R_INNER} fill="none" stroke="var(--color-line)" />
      <circle cx={C} cy={C} r={R_MID} fill="none" stroke="var(--color-line)" strokeDasharray="2 6" />
      <circle cx={C} cy={C} r={R_OUTER} fill="none" stroke="var(--color-line)" />

      <g className="animate-orbit-rev" style={spin}>
        {mid.map((p, i) => (
          <rect
            key={i}
            x={p.x - 5}
            y={p.y - 5}
            width={10}
            height={10}
            rx={2}
            fill="var(--color-raised)"
            stroke="var(--color-line-strong)"
          />
        ))}
      </g>

      <g className="animate-orbit" style={spin}>
        {dots
          .filter((d) => d.on)
          .map((d, i) => (
            <line
              key={`s${i}`}
              x1={C}
              y1={C}
              x2={d.x}
              y2={d.y}
              stroke="var(--color-accent)"
              strokeOpacity="0.32"
              strokeWidth="1.2"
            />
          ))}
        {dots.map((d, i) =>
          d.on ? (
            <g key={i}>
              <circle cx={d.x} cy={d.y} r={16} fill="var(--color-accent)" fillOpacity="0.12" />
              <circle cx={d.x} cy={d.y} r={7} fill="var(--color-accent)" />
            </g>
          ) : (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={6.5}
              fill="var(--color-paper)"
              stroke="var(--color-ink-3)"
              strokeWidth="1.4"
            />
          ),
        )}
      </g>

      <circle
        cx={C}
        cy={C}
        r={38}
        fill="var(--color-accent-soft)"
        stroke="var(--color-accent)"
        strokeOpacity="0.45"
      />
      {/* Same drawing as KeyholderMark (24-unit grid), scaled to the core. */}
      <g
        transform={`translate(${C - 26} ${C - 26}) scale(2.1667)`}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="1.6"
      >
        <circle cx="8" cy="12" r="4.25" />
        <path d="M12.25 12H21M17.5 12v3.25M20.5 12v2.25" strokeLinecap="round" />
        <circle cx="8" cy="12" r="1.1" fill="var(--color-accent)" stroke="none" />
      </g>
    </svg>
  );
}
