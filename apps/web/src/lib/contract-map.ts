import type { Tone } from './verdict';

/**
 * Draws the map on the home page: one dot per contract, one cluster per project. Plain 2D canvas.
 * The page asks for frames only while the map is on screen.
 */
export interface Dot {
  tone: Tone;
  domain: string;
  /** Set by `layout`. */
  x: number;
  y: number;
}

interface Cluster {
  domain: string;
  dots: Dot[];
  x: number;
  y: number;
  r: number;
}

export interface MapLayout {
  width: number;
  height: number;
  /** Distance unit; a dot is a bit smaller. */
  unit: number;
  clusters: Cluster[];
  /** The middle: clusters left of it come in from the left. */
  cx: number;
}

const COLOR = { hot: '#fdda24', on: '#0d0c22', rest: '#ffffff' };
const LABEL = 20;
const GOLDEN = 2.39996;
const ORDER: Record<Tone, number> = { hot: 0, mid: 1, off: 2 };
/** Where the largest projects start, as a share of the free area. The rest finds its own place. */
const SEATS: [number, number][] = [
  [0.42, 0.5],
  [0.74, 0.42],
  [0.2, 0.3],
  [0.17, 0.76],
  [0.92, 0.7],
  [0.62, 0.84],
  [0.6, 0.14],
  [0.9, 0.2],
  [0.06, 0.5],
];

const labelled = (count: number, width: number) => count > (width < 760 ? 20 : 8);

export function layout(dots: Dot[], width: number, height: number, top: number, bottom: number): MapLayout {
  const margin = width < 760 ? 14 : 34;
  const box = { x0: margin, y0: top, x1: width - margin, y1: Math.max(bottom, top + 120) };
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;

  const byDomain = new Map<string, Dot[]>();
  for (const d of dots) byDomain.set(d.domain, [...(byDomain.get(d.domain) ?? []), d]);
  const groups = [...byDomain].sort((a, b) => b[1].length - a[1].length);
  const largest = groups[0]?.[1].length ?? 1;
  const unit = Math.min(
    Math.sqrt((0.34 * w * h) / (Math.PI * Math.max(dots.length, 1))),
    (h / 2 / Math.sqrt(largest)) * 0.93,
  );

  // The same seed every time: the map must not change its shape between visits.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const clusters = groups.map(([domain, ds], i): Cluster => {
    const [sx, sy] = SEATS[i] ?? [random(), random()];
    const n = ds.length;
    return {
      domain,
      dots: ds.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]),
      x: box.x0 + w * sx,
      y: box.y0 + h * sy,
      r: unit * Math.sqrt(n) + unit * (n > 4 ? 1.05 : 0.75) + (labelled(n, width) ? LABEL : 0),
    };
  });

  // Push overlapping clusters apart; a big one moves less than a small one.
  for (let step = 0; step < 500; step++) {
    let moved = false;
    for (let i = 0; i < clusters.length; i++) {
      const a = clusters[i]!;
      for (let j = i + 1; j < clusters.length; j++) {
        const b = clusters[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 1;
        const overlap = a.r + b.r - distance;
        if (overlap <= 0.01) continue;
        moved = true;
        const share = b.dots.length / (a.dots.length + b.dots.length);
        const ux = (dx / distance) * overlap;
        const uy = (dy / distance) * overlap;
        a.x -= ux * share;
        a.y -= uy * share;
        b.x += ux * (1 - share);
        b.y += uy * (1 - share);
      }
      a.x = Math.min(box.x1 - a.r, Math.max(box.x0 + a.r, a.x));
      a.y = Math.min(box.y1 - a.r, Math.max(box.y0 + a.r, a.y));
    }
    if (!moved) break;
  }

  for (const c of clusters) {
    c.dots.forEach((d, i) => {
      const distance = c.dots.length === 1 ? 0 : unit * Math.sqrt(i + 0.4);
      const angle = i * GOLDEN + c.x;
      d.x = c.x + Math.cos(angle) * distance;
      d.y = c.y + Math.sin(angle) * distance;
    });
  }
  return { width, height, unit, clusters, cx: width / 2 };
}

/** How long the clusters take to arrive, all of them together. */
export const ARRIVAL_MS = 1900;
const TRAVEL_MS = 1300;
/** One yellow dot sends out a ring for `PING_MS`, then rests until its turn comes again. */
const PING_MS = 1800;
const PING_EVERY_MS = 11_000;

const settle = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

export interface MapState {
  /** Milliseconds since the map appeared. Infinity draws the finished map without any motion. */
  time: number;
  /** The dots to show in full; the others step back. Null shows all of them. */
  lit: ReadonlySet<Dot> | null;
  /** The dot under the pointer and the picked one. */
  marked: (Dot | null)[];
  font: string;
}

export function draw(ctx: CanvasRenderingContext2D, map: MapLayout, state: MapState) {
  const { unit, cx, width } = map;
  const moving = Number.isFinite(state.time);
  ctx.clearRect(0, 0, width, map.height);
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };

  let hot = 0;
  map.clusters.forEach((c, n) => {
    // Clusters fly in from the side they belong to, the large ones first, and then float in place.
    const start = (n / map.clusters.length) * (ARRIVAL_MS - TRAVEL_MS);
    const side = c.x < cx ? -1 : 1;
    const dx = moving ? Math.sin(state.time / 2600 + n * 1.7) * 3.5 : 0;
    const dy = moving ? Math.cos(state.time / 3100 + n * 2.3) * 5 : 0;
    c.dots.forEach((d, i) => {
      const came = moving ? settle((state.time - start - (i % 24) * 14) / TRAVEL_MS) : 1;
      const x = d.x + dx + side * (1 - came) * width * 0.55;
      const y = d.y + dy;
      const near = state.marked.includes(d);
      const r = unit * (d.tone === 'hot' ? 0.86 : 0.66) * (near ? 1.35 : 1);
      const alpha = came * (state.lit && !state.lit.has(d) ? 0.12 : 1);
      if (d.tone === 'hot') {
        const beat = (state.time + hot++ * 1931) % PING_EVERY_MS;
        if (moving && came === 1 && beat < PING_MS) {
          const p = beat / PING_MS;
          ctx.globalAlpha = alpha * (1 - p) * 0.9;
          ctx.strokeStyle = COLOR.hot;
          ctx.lineWidth = 2;
          circle(x, y, r * (1 + settle(p) * 2.4));
          ctx.stroke();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = COLOR.hot;
        circle(x, y, r);
        ctx.fill();
        if (r > 4.6) keyhole(ctx, x, y, r);
      } else if (d.tone === 'mid') {
        ctx.globalAlpha = alpha * 0.62;
        ctx.fillStyle = COLOR.rest;
        circle(x, y, r);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = COLOR.rest;
        ctx.lineWidth = Math.max(1, unit * 0.11);
        circle(x, y, r);
        ctx.stroke();
      }
      if (near) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = COLOR.rest;
        ctx.lineWidth = 2.5;
        circle(x, y, r + 5);
        ctx.stroke();
      }
    });
    if (labelled(c.dots.length, width)) {
      ctx.globalAlpha = moving ? settle((state.time - ARRIVAL_MS * 0.75) / 700) : 1;
      ctx.fillStyle = COLOR.rest;
      ctx.textAlign = 'center';
      ctx.font = `600 ${width < 760 ? 13 : 15}px ${state.font}`;
      ctx.fillText(c.domain, c.x + dx, c.y + dy + c.r - 6);
    }
  });
  ctx.globalAlpha = 1;
}

function keyhole(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = COLOR.on;
  ctx.beginPath();
  ctx.arc(x, y - r * 0.2, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, y - r * 0.1);
  ctx.lineTo(x + r * 0.1, y - r * 0.1);
  ctx.lineTo(x + r * 0.26, y + r * 0.54);
  ctx.lineTo(x - r * 0.26, y + r * 0.54);
  ctx.fill();
}

/** The dot under the pointer, or the closest one within a comfortable distance for a finger. */
export function dotAt(map: MapLayout, x: number, y: number): Dot | null {
  let best: Dot | null = null;
  let distance = Math.max(16, map.unit);
  for (const c of map.clusters) {
    for (const d of c.dots) {
      const here = Math.hypot(d.x - x, d.y - y);
      if (here < distance) {
        distance = here;
        best = d;
      }
    }
  }
  return best;
}
