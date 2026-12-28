import { describe, expect, it } from 'vitest';
import {
  integrate, pIntegral, pIntegralFromZero, pIntegralToInfinity, secondDerivativeYX, signChanges, splitAlong, washerVolume,
} from './index';

const close = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe('sign changes', () => {
  it('finds where (t − 1)(t − 3) changes sign', () => {
    const r = signChanges((t) => (t - 1) * (t - 3), 0, 4.5);
    expect(r.length).toBe(2);
    close(r[0], 1);
    close(r[1], 3);
  });
  it('ignores a touch without a crossing', () => {
    expect(signChanges((t) => (t - 1) ** 2, 0, 2)).toEqual([]);
  });
});

describe('p-integrals', () => {
  it('∫₁^b x^(−2) dx = 1 − 1/b', () => close(pIntegral(2, 1, 10), 0.9));
  it('∫₁^b 1/x dx = ln b', () => close(pIntegral(1, 1, Math.E), 1));
  it('agrees with numerical integration', () => close(pIntegral(1.5, 1, 9), integrate((x) => x ** -1.5, 1, 9)));
  it('∫₁^∞ x^(−p) converges only for p > 1', () => {
    close(pIntegralToInfinity(2), 1);
    expect(pIntegralToInfinity(1)).toBe(Infinity);
  });
  it('∫₀¹ x^(−p) converges only for p < 1', () => {
    close(pIntegralFromZero(0.5), 2);
    expect(pIntegralFromZero(1)).toBe(Infinity);
  });
});

describe('parametric second derivative', () => {
  it('d²y/dx² for (cos t, sin t) at π/4 is −2√2', () => {
    close(secondDerivativeYX((t) => [Math.cos(t), Math.sin(t)], Math.PI / 4), -2 * Math.SQRT2, 1e-4);
  });
  it('is undefined where dx/dt = 0', () => {
    expect(Number.isNaN(secondDerivativeYX((t) => [t * t, t ** 3 - 3 * t], 0))).toBe(true);
  });
});

describe('vectors', () => {
  it('splits acceleration into parts along and across velocity', () => {
    const { along, across } = splitAlong([1, 1], [2, 0]);
    expect(along).toEqual([1, 0]);
    expect(across).toEqual([0, 1]);
  });
});

describe('textbook values the modules rely on', () => {
  it('washer about y = −1 between y = x and y = x² on [0, 1] is 7π/15', () => {
    close(washerVolume((x) => x + 1, (x) => x * x + 1, 0, 1), (7 * Math.PI) / 15);
  });
  it('one arch of the cycloid has length 8', () => {
    close(integrate((t) => Math.hypot(1 - Math.cos(t), Math.sin(t)), 0, 2 * Math.PI), 8);
  });
  it('area between sin and cos on [0, π] is 2√2, though ∫(sin − cos) = 2', () => {
    close(integrate((x) => Math.abs(Math.sin(x) - Math.cos(x)), 0, Math.PI), 2 * Math.SQRT2, 1e-5);
    close(integrate((x) => Math.sin(x) - Math.cos(x), 0, Math.PI), 2);
  });
  it('the parabola region has area 4.5 sliced either way', () => {
    close(integrate((x) => x + 2 - x * x, -1, 2), 4.5);
    close(integrate((y) => Math.sqrt(y) - (y <= 1 ? -Math.sqrt(y) : y - 2), 0, 4), 4.5, 1e-5);
  });
  it('2 sin t on [0, 2π]: displacement 0, distance 8', () => {
    close(integrate((t) => 2 * Math.sin(t), 0, 2 * Math.PI), 0);
    close(integrate((t) => Math.abs(2 * Math.sin(t)), 0, 2 * Math.PI), 8, 1e-5);
  });
  it('integration by parts: ∫₁^e ln x dx + ∫₀¹ eᵘ du = e', () => {
    close(integrate(Math.log, 1, Math.E) + integrate(Math.exp, 0, 1), Math.E);
  });
});
