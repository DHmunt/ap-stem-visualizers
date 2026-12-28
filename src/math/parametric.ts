import { integrate } from './integrate';

export type Vec2 = [number, number];
export type Curve = (t: number) => Vec2;

/** Velocity vector ⟨dx/dt, dy/dt⟩ by central differences. */
export function velocity(r: Curve, t: number, h = 1e-5): Vec2 {
  const [x1, y1] = r(t + h);
  const [x0, y0] = r(t - h);
  return [(x1 - x0) / (2 * h), (y1 - y0) / (2 * h)];
}

/** Acceleration vector ⟨d²x/dt², d²y/dt²⟩ by central differences. */
export function acceleration(r: Curve, t: number, h = 1e-4): Vec2 {
  const [xp, yp] = r(t + h);
  const [x, y] = r(t);
  const [xm, ym] = r(t - h);
  return [(xp - 2 * x + xm) / (h * h), (yp - 2 * y + ym) / (h * h)];
}

export function magnitude([x, y]: Vec2): number {
  return Math.hypot(x, y);
}

export function speed(r: Curve, t: number): number {
  return magnitude(velocity(r, t));
}

export type Slope =
  | { kind: 'finite'; value: number }
  | { kind: 'vertical' }
  | { kind: 'undefined' };

/**
 * dy/dx = (dy/dt) / (dx/dt). When dx/dt is 0 the tangent is vertical (or,
 * if dy/dt is also 0, the particle is momentarily stopped and the slope is
 * undefined at that instant).
 */
export function slopeDyDx(r: Curve, t: number, eps = 1e-8): Slope {
  const [dx, dy] = velocity(r, t);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { kind: 'undefined' };
  const scale = Math.max(1, Math.abs(dx), Math.abs(dy));
  if (Math.abs(dx) <= eps * scale) {
    return Math.abs(dy) <= eps * scale ? { kind: 'undefined' } : { kind: 'vertical' };
  }
  return { kind: 'finite', value: dy / dx };
}

/** Arc length ∫ √((dx/dt)² + (dy/dt)²) dt from t = a to t = b. */
export function arcLength(r: Curve, a: number, b: number): number {
  return integrate((t) => speed(r, t), a, b, 1e-10);
}

/** Length of the polygon through n + 1 equally spaced points on the curve. */
export function polylineLength(r: Curve, a: number, b: number, n: number): number {
  const count = Math.max(1, Math.floor(n));
  let total = 0;
  let prev = r(a);
  for (let i = 1; i <= count; i++) {
    const next = r(a + ((b - a) * i) / count);
    total += Math.hypot(next[0] - prev[0], next[1] - prev[1]);
    prev = next;
  }
  return total;
}

/**
 * d²y/dx² = [d/dt (dy/dx)] / (dx/dt). NaN where dx/dt is (nearly) zero or
 * the slope is not defined, so it reads "undefined".
 */
export function secondDerivativeYX(r: Curve, t: number, h = 1e-4): number {
  const slopeAt = (s: number) => {
    const [dx, dy] = velocity(r, s);
    return dy / dx;
  };
  const [dx] = velocity(r, t);
  if (Math.abs(dx) < 1e-6) return NaN;
  const dSlope = (slopeAt(t + h) - slopeAt(t - h)) / (2 * h);
  const value = dSlope / dx;
  return Number.isFinite(value) ? value : NaN;
}

/** Dot product. */
export function dot(a: Vec2, b: Vec2): number {
  return a[0] * b[0] + a[1] * b[1];
}

/** Splits a into the part along v and the part perpendicular to v. */
export function splitAlong(a: Vec2, v: Vec2): { along: Vec2; across: Vec2 } {
  const vv = dot(v, v);
  if (vv < 1e-12) return { along: [0, 0], across: a };
  const k = dot(a, v) / vv;
  const along: Vec2 = [k * v[0], k * v[1]];
  return { along, across: [a[0] - along[0], a[1] - along[1]] };
}
