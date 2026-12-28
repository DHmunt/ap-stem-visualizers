/**
 * Exact value of ∫_a^b x^(−p) dx for 0 < a < b (no infinite endpoints).
 * Used for the p-integral readouts so they don't depend on numerical
 * integration over very long intervals.
 */
export function pIntegral(p: number, a: number, b: number): number {
  if (!(a > 0) || !(b > 0)) return NaN;
  if (Math.abs(p - 1) < 1e-12) return Math.log(b) - Math.log(a);
  return (b ** (1 - p) - a ** (1 - p)) / (1 - p);
}

/** ∫_1^∞ x^(−p) dx: 1/(p − 1) when p > 1, otherwise it diverges (Infinity). */
export function pIntegralToInfinity(p: number): number {
  return p > 1 ? 1 / (p - 1) : Infinity;
}

/** ∫_0^1 x^(−p) dx: 1/(1 − p) when p < 1, otherwise it diverges (Infinity). */
export function pIntegralFromZero(p: number): number {
  return p < 1 ? 1 / (1 - p) : Infinity;
}
