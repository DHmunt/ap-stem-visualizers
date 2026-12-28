import type { Fn } from './integrate';
import type { Vec2 } from './parametric';

export interface SignedRegions {
  /** Polygons for the parts that add to ∫_from^to f. */
  adds: Vec2[][];
  /** Polygons for the parts that subtract from it. */
  subtracts: Vec2[][];
}

/**
 * Polygons that shade the region between f and the x-axis from `from` to
 * `to`, split by whether each part adds to or subtracts from ∫_from^to f.
 * When to < from the orientation flips: area above the axis subtracts.
 * Stretches where f is not finite are left out.
 */
export function signedRegions(f: Fn, from: number, to: number, samples = 240): SignedRegions {
  const result: SignedRegions = { adds: [], subtracts: [] };
  if (from === to) return result;
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const flipped = to < from;

  let above: Vec2[] = [];
  let below: Vec2[] = [];
  const close = () => {
    if (above.length > 1) {
      const polyAbove: Vec2[] = [[above[0][0], 0], ...above, [above[above.length - 1][0], 0]];
      const polyBelow: Vec2[] = [[below[0][0], 0], ...below, [below[below.length - 1][0], 0]];
      (flipped ? result.subtracts : result.adds).push(polyAbove);
      (flipped ? result.adds : result.subtracts).push(polyBelow);
    }
    above = [];
    below = [];
  };

  for (let i = 0; i <= samples; i++) {
    const x = lo + ((hi - lo) * i) / samples;
    const y = f(x);
    if (!Number.isFinite(y)) {
      close();
      continue;
    }
    above.push([x, Math.max(y, 0)]);
    below.push([x, Math.min(y, 0)]);
  }
  close();
  return result;
}

/** A y-range that fits f on [a, b] (ignoring non-finite values), padded and always including 0. */
export function fitRange(f: Fn, a: number, b: number, pad = 0.14, samples = 300): [number, number] {
  let lo = 0;
  let hi = 0;
  for (let i = 0; i <= samples; i++) {
    const y = f(a + ((b - a) * i) / samples);
    if (!Number.isFinite(y)) continue;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  return [lo - span * pad, hi + span * pad];
}

/** Snaps a value to a grid step, e.g. 0.05, for tidy dragged values. */
export function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

/** Bounding box of a parametric curve on [t0, t1], padded, for choosing a view. */
export function curveBounds(
  r: (t: number) => [number, number], t0: number, t1: number, pad = 0.15, samples = 400,
): { x: [number, number]; y: [number, number] } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= samples; i++) {
    const [x, y] = r(t0 + ((t1 - t0) * i) / samples);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (!Number.isFinite(x0)) return { x: [-1, 1], y: [-1, 1] };
  const w = Math.max(x1 - x0, 0.5);
  const h = Math.max(y1 - y0, 0.5);
  const p = Math.max(w, h) * pad;
  return { x: [x0 - p, x1 + p], y: [y0 - p, y1 + p] };
}
