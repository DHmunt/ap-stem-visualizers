import { integrate, type Fn } from './integrate';

/** Disk method: V = π ∫_a^b r(x)² dx. */
export function diskVolume(radius: Fn, a: number, b: number): number {
  return Math.PI * integrate((x) => radius(x) ** 2, a, b);
}

/** Washer method: V = π ∫_a^b (R(x)² − r(x)²) dx. */
export function washerVolume(outer: Fn, inner: Fn, a: number, b: number): number {
  return Math.PI * integrate((x) => outer(x) ** 2 - inner(x) ** 2, a, b);
}
