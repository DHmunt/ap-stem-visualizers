import { describe, expect, it } from 'vitest';
import {
  accumulationTable,
  arcLength,
  derivative,
  diskVolume,
  fmt,
  integrate,
  parseFunction,
  polylineLength,
  riemannSum,
  slopeDyDx,
} from './index';

const TOL = 1e-6;
const close = (actual: number, expected: number, tol = TOL) =>
  expect(Math.abs(actual - expected)).toBeLessThan(tol);

describe('definite integrals', () => {
  it('∫₀¹ x² dx = 1/3', () => close(integrate((x) => x * x, 0, 1), 1 / 3));
  it('∫₀^π sin x dx = 2', () => close(integrate(Math.sin, 0, Math.PI), 2));
  it('reversing the limits flips the sign', () => close(integrate((x) => x * x, 1, 0), -1 / 3));
  it('signed area: ∫₀^{3π/2} sin x dx = 1', () => close(integrate(Math.sin, 0, (3 * Math.PI) / 2), 1));
  it('returns NaN where the integrand is undefined', () => {
    expect(Number.isNaN(integrate((x) => 1 / x, -1, 1))).toBe(true);
  });
});

describe('Riemann sums', () => {
  it('left sum of x² on [0, 1] with n = 4 is 0.21875', () => {
    close(riemannSum((x) => x * x, 0, 1, 4, 'left').total, 0.21875);
  });
  it('right sum of x² on [0, 1] with n = 4 is 0.46875', () => {
    close(riemannSum((x) => x * x, 0, 1, 4, 'right').total, 0.46875);
  });
  it('trapezoid is the average of left and right', () => {
    const f = (x: number) => Math.exp(x);
    const l = riemannSum(f, 0, 2, 7, 'left').total;
    const r = riemannSum(f, 0, 2, 7, 'right').total;
    close(riemannSum(f, 0, 2, 7, 'trapezoid').total, (l + r) / 2, 1e-12);
  });
  it('midpoint sum converges to the integral', () => {
    close(riemannSum(Math.cos, 0, 1, 2000, 'midpoint').total, Math.sin(1), 1e-7);
  });
});

describe('derivatives', () => {
  it('central-difference derivative of sin x at x = 0 is 1', () => close(derivative(Math.sin, 0), 1));
});

describe('improper integrals (partial integrals)', () => {
  for (const b of [10, 100, 1000]) {
    it(`∫₁^${b} 1/x² dx = 1 − 1/${b}`, () => close(integrate((x) => 1 / (x * x), 1, b), 1 - 1 / b));
  }
});

describe('parametric curves', () => {
  const circle = (t: number): [number, number] => [Math.cos(t), Math.sin(t)];
  it('arc length of (cos t, sin t) on [0, 2π] is 2π', () => close(arcLength(circle, 0, 2 * Math.PI), 2 * Math.PI));
  it('polyline length approaches the arc length', () => {
    close(polylineLength(circle, 0, 2 * Math.PI, 20000), 2 * Math.PI, 1e-6);
  });
  it('dy/dx for (cos t, sin t) at t = π/4 is −1', () => {
    const s = slopeDyDx(circle, Math.PI / 4);
    expect(s.kind).toBe('finite');
    if (s.kind === 'finite') close(s.value, -1);
  });
  it('reports a vertical tangent when dx/dt = 0', () => {
    expect(slopeDyDx(circle, 0).kind).toBe('vertical');
  });
});

describe('volumes', () => {
  it('disk-method volume of a unit sphere is 4π/3', () => {
    close(diskVolume((x) => Math.sqrt(Math.max(0, 1 - x * x)), -1, 1), (4 * Math.PI) / 3);
  });
});

describe('u-substitution', () => {
  it('∫₀¹ 2x·cos(x²) dx = ∫₀¹ cos u du = sin 1', () => {
    const lhs = integrate((x) => 2 * x * Math.cos(x * x), 0, 1);
    const rhs = integrate(Math.cos, 0, 1);
    close(lhs, rhs);
    close(lhs, Math.sin(1));
  });
});

describe('accumulation table', () => {
  it('matches ∫ₐˣ cos t dt = sin x − sin a', () => {
    const A = accumulationTable(Math.cos, 1, -1, 6, 600);
    for (const x of [-1, 0, 1, 2.5, 6]) close(A(x), Math.sin(x) - Math.sin(1), 1e-4);
  });
});

describe('formatting', () => {
  it('never shows NaN or Infinity', () => {
    expect(fmt(NaN)).toBe('undefined');
    expect(fmt(Infinity)).toBe('undefined');
  });
  it('uses a true minus sign and trims zeros', () => {
    expect(fmt(-0.5)).toBe('−0.5');
    expect(fmt(2)).toBe('2');
  });
});

describe('parsing typed functions', () => {
  it('reads implicit multiplication and functions', () => {
    const r = parseFunction('2x + sin(x)');
    expect(r.ok).toBe(true);
    if (r.ok) close(r.fn(1), 2 + Math.sin(1));
  });
  it('rejects unknown variables with a helpful message', () => {
    const r = parseFunction('y^2');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('"y"');
  });
  it('accepts t when t is allowed', () => {
    const r = parseFunction('e^(-t^2)', ['t', 'x']);
    expect(r.ok).toBe(true);
    if (r.ok) close(r.fn(0), 1);
  });
  it('returns NaN, not a complex number, outside the domain', () => {
    const r = parseFunction('sqrt(x)');
    expect(r.ok).toBe(true);
    if (r.ok) expect(Number.isNaN(r.fn(-4))).toBe(true);
  });
});
