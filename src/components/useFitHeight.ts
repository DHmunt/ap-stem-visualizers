import { useEffect, useState } from 'react';

interface FitOptions {
  /** Height to use when there is room. */
  ideal: number;
  /** Never shrink below this. */
  min: number;
  /** Pixels the rest of the model panel needs (controls, readouts, labels). */
  reserve: number;
  /** How many graphs share the space. */
  count?: number;
}

/**
 * Graph height that lets the whole model panel fit in the window on wide
 * screens, so it can stay pinned while the student reads the notes and
 * hovers formula terms. On narrow screens the panel scrolls, so use `ideal`.
 */
export function useFitHeight({ ideal, min, reserve, count = 1 }: FitOptions): number {
  const compute = () => {
    if (typeof window === 'undefined' || window.innerWidth < 1000) return ideal;
    const available = (window.innerHeight - 24 - reserve) / count;
    return Math.round(Math.max(min, Math.min(ideal, available)));
  };
  const [height, setHeight] = useState(compute);
  useEffect(() => {
    const onResize = () => setHeight(compute());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ideal, min, reserve, count]);
  return height;
}
