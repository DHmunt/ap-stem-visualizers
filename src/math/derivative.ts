import type { Fn } from './integrate';

/** Central-difference estimate of f′(x). */
export function derivative(f: Fn, x: number, h = 1e-5): number {
  return (f(x + h) - f(x - h)) / (2 * h);
}

/** Central-difference estimate of f″(x). */
export function secondDerivative(f: Fn, x: number, h = 1e-4): number {
  return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
}

/** Slope of the secant line through (a, f(a)) and (a + h, f(a + h)). */
export function secantSlope(f: Fn, a: number, h: number): number {
  if (h === 0) return NaN;
  return (f(a + h) - f(a)) / h;
}
