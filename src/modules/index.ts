import type { ComponentType } from 'react';
import { RiemannSums } from './i1/RiemannSums';
import { Accumulation } from './i2/Accumulation';
import { MotionOnALine } from './i3/MotionOnALine';
import { USub } from './usub/USub';
import { Techniques } from './i4/Techniques';
import { Improper } from './i5/Improper';
import { AreaBetween } from './i6/AreaBetween';
import { ParametricCurves } from './p1/ParametricCurves';
import { ParametricDerivatives } from './p2/ParametricDerivatives';
import { ArcLength } from './p3/ArcLength';
import { MotionVectors } from './v1/MotionVectors';
import { VelocityToPosition } from './v2/VelocityToPosition';

/** Component for every module except I8 (volumes), which App loads on demand. */
export const builtModules: Record<string, ComponentType> = {
  I1: RiemannSums,
  I2: Accumulation,
  I3: MotionOnALine,
  I4: USub,
  I5: Techniques,
  I6: Improper,
  I7: AreaBetween,
  P1: ParametricCurves,
  P2: ParametricDerivatives,
  P3: ArcLength,
  V1: MotionVectors,
  V2: VelocityToPosition,
};
