export type Fn = (x: number) => number;

const MAX_EVALS = 200_000;

function simpson(a: number, b: number, fa: number, fm: number, fb: number): number {
  return ((b - a) / 6) * (fa + 4 * fm + fb);
}

/**
 * Definite integral of f from a to b by adaptive Simpson's rule.
 * Returns NaN when f is not finite somewhere it is sampled (the integral is
 * undefined or improper there), so callers can show "undefined".
 */
export function integrate(f: Fn, a: number, b: number, tol = 1e-10, maxDepth = 48): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  if (a === b) return 0;
  if (a > b) return -integrate(f, b, a, tol, maxDepth);

  let evals = 0;
  const g = (x: number) => {
    evals++;
    return f(x);
  };

  const recurse = (
    lo: number, hi: number, flo: number, fmid: number, fhi: number,
    whole: number, eps: number, depth: number,
  ): number => {
    const mid = (lo + hi) / 2;
    const lm = (lo + mid) / 2;
    const rm = (mid + hi) / 2;
    const flm = g(lm);
    const frm = g(rm);
    const left = simpson(lo, mid, flo, flm, fmid);
    const right = simpson(mid, hi, fmid, frm, fhi);
    const delta = left + right - whole;
    if (!Number.isFinite(delta)) return NaN;
    if (depth <= 0 || evals > MAX_EVALS || Math.abs(delta) <= 15 * eps) {
      return left + right + delta / 15;
    }
    const nextEps = Math.max(eps / 2, 1e-15);
    return (
      recurse(lo, mid, flo, flm, fmid, left, nextEps, depth - 1) +
      recurse(mid, hi, fmid, frm, fhi, right, nextEps, depth - 1)
    );
  };

  // Start from 8 panels so symmetric or periodic integrands can't fool the
  // first error estimate.
  const panels = 8;
  const width = (b - a) / panels;
  let total = 0;
  for (let i = 0; i < panels; i++) {
    const lo = a + i * width;
    const hi = i === panels - 1 ? b : lo + width;
    const flo = g(lo);
    const fhi = g(hi);
    const fmid = g((lo + hi) / 2);
    if (![flo, fhi, fmid].every(Number.isFinite)) return NaN;
    total += recurse(lo, hi, flo, fmid, fhi, simpson(lo, hi, flo, fmid, fhi), tol / panels, maxDepth);
  }
  return total;
}

/**
 * A fast stand-in for x ↦ ∫_a^x f(t) dt over [lo, hi], for drawing curves.
 * Values are exact (to integrate's tolerance) at the grid points and linearly
 * interpolated between them. Readouts should call integrate directly.
 */
export function accumulationTable(f: Fn, a: number, lo: number, hi: number, steps = 400): Fn {
  const start = Math.min(lo, a);
  const end = Math.max(hi, a);
  const h = (end - start) / steps;
  const xs: number[] = [];
  const raw: number[] = [0];
  for (let i = 0; i <= steps; i++) xs.push(start + i * h);
  for (let i = 1; i <= steps; i++) raw.push(raw[i - 1] + integrate(f, xs[i - 1], xs[i], 1e-9, 20));
  // Shift so the table equals zero at x = a.
  const offset = interpolate(xs, raw, a);
  const values = raw.map((v) => v - offset);
  return (x: number) => interpolate(xs, values, x);
}

function interpolate(xs: number[], ys: number[], x: number): number {
  const n = xs.length - 1;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n]) return ys[n];
  const h = xs[1] - xs[0];
  const i = Math.min(n - 1, Math.floor((x - xs[0]) / h));
  const t = (x - xs[i]) / h;
  return ys[i] + t * (ys[i + 1] - ys[i]);
}
