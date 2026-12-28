import type { Curve } from '../math';

export interface CurveChoice {
  id: string;
  label: string;
  r: Curve;
  t0: number;
  t1: number;
  /** Another parameterization of the same path, for comparison. */
  alt?: { label: string; r: Curve };
}

const { cos, sin, PI } = Math;

export const CIRCLE: CurveChoice = {
  id: 'circle', label: 'Circle: ⟨cos t, sin t⟩', r: (t) => [cos(t), sin(t)], t0: 0, t1: 2 * PI,
  alt: { label: '⟨cos 2t, sin 2t⟩: twice as fast', r: (t) => [cos(2 * t), sin(2 * t)] },
};
export const LOOP: CurveChoice = {
  id: 'loop', label: 'Loop: ⟨t², t³ − 3t⟩', r: (t) => [t * t, t ** 3 - 3 * t], t0: -2.1, t1: 2.1,
  alt: { label: '⟨t², −(t³ − 3t)⟩: same loop, opposite direction', r: (t) => [t * t, -(t ** 3 - 3 * t)] },
};
export const CYCLOID: CurveChoice = {
  id: 'cycloid', label: 'Cycloid: ⟨t − sin t, 1 − cos t⟩', r: (t) => [t - sin(t), 1 - cos(t)], t0: 0, t1: 4 * PI,
};
export const ELLIPSE: CurveChoice = {
  id: 'ellipse', label: 'Ellipse: ⟨3 cos t, 2 sin t⟩', r: (t) => [3 * cos(t), 2 * sin(t)], t0: 0, t1: 2 * PI,
  alt: { label: 'Same ellipse, starting slow and finishing fast', r: (t) => { const s = (t / (2 * PI)) ** 2 * 2 * PI; return [3 * cos(s), 2 * sin(s)]; } },
};
export const BALL: CurveChoice = {
  id: 'ball', label: 'Thrown ball: ⟨2t, 4t − t²⟩', r: (t) => [2 * t, 4 * t - t * t], t0: 0, t1: 4,
};
export const PARABOLA: CurveChoice = {
  id: 'parabola', label: 'y = x² as ⟨t, t²⟩, 0 ≤ t ≤ 1', r: (t) => [t, t * t], t0: 0, t1: 1,
};
export const CIRCLE_TWICE: CurveChoice = {
  id: 'twice', label: 'Circle twice: ⟨cos 2t, sin 2t⟩', r: (t) => [cos(2 * t), sin(2 * t)], t0: 0, t1: 2 * PI,
};
