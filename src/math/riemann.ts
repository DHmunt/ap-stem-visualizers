import type { Fn } from './integrate';

export type RiemannMethod = 'left' | 'right' | 'midpoint' | 'trapezoid';

export interface RiemannPiece {
  /** Left and right edges of the subinterval. */
  x0: number;
  x1: number;
  /** Where f is sampled for a rectangle (left, right or middle). For a trapezoid, the midpoint. */
  sampleX: number;
  /** Rectangle height f(sampleX). For a trapezoid, the average of the two side heights. */
  height: number;
  /** Side heights f(x0) and f(x1), used to draw trapezoids. */
  y0: number;
  y1: number;
  /** Signed area of this piece. */
  area: number;
}

export interface RiemannResult {
  total: number;
  dx: number;
  pieces: RiemannPiece[];
}

export function riemannSum(f: Fn, a: number, b: number, n: number, method: RiemannMethod): RiemannResult {
  const count = Math.max(1, Math.floor(n));
  const dx = (b - a) / count;
  const pieces: RiemannPiece[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const x0 = a + i * dx;
    const x1 = i === count - 1 ? b : a + (i + 1) * dx;
    const y0 = f(x0);
    const y1 = f(x1);
    let sampleX: number;
    let height: number;
    if (method === 'left') {
      sampleX = x0;
      height = y0;
    } else if (method === 'right') {
      sampleX = x1;
      height = y1;
    } else if (method === 'midpoint') {
      sampleX = (x0 + x1) / 2;
      height = f(sampleX);
    } else {
      sampleX = (x0 + x1) / 2;
      height = (y0 + y1) / 2;
    }
    const area = height * dx;
    total += area;
    pieces.push({ x0, x1, sampleX, height, y0, y1, area });
  }
  return { total, dx, pieces };
}
