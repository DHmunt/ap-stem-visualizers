import type { Fn } from './integrate';

/**
 * Points in [a, b] where f changes sign, found by sampling and then
 * bisection. Used for turning points (v = 0), tangents (dx/dt = 0) and where
 * two curves cross. Touching zero without crossing is not reported.
 */
export function signChanges(f: Fn, a: number, b: number, samples = 600): number[] {
  const roots: number[] = [];
  let x0 = a;
  let y0 = f(a);
  for (let i = 1; i <= samples; i++) {
    const x1 = a + ((b - a) * i) / samples;
    const y1 = f(x1);
    if (Number.isFinite(y0) && Number.isFinite(y1)) {
      if (y0 === 0 && i === 1) {
        // A root exactly at the start is not a change of sign inside the interval.
      } else if (y1 === 0) {
        const y2 = f(x1 + (b - a) / samples);
        if (Number.isFinite(y2) && Math.sign(y2) !== 0 && Math.sign(y2) !== Math.sign(y0) && x1 < b) roots.push(x1);
      } else if (y0 !== 0 && Math.sign(y0) !== Math.sign(y1)) {
        let lo = x0;
        let hi = x1;
        let flo = y0;
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          const fm = f(mid);
          if (!Number.isFinite(fm)) break;
          if (Math.sign(fm) === Math.sign(flo)) {
            lo = mid;
            flo = fm;
          } else {
            hi = mid;
          }
        }
        roots.push((lo + hi) / 2);
      }
    }
    x0 = x1;
    y0 = y1;
  }
  return roots;
}
