import { useState } from 'react';
import { useAnimationFrame } from './controls';

/** Time t that can be played from t0 to t1, at a pace that takes about `seconds` at 1× speed. */
export function useTimeline(t0: number, t1: number, start: number, seconds = 8) {
  const [t, setT] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  useAnimationFrame(playing, (dt) => {
    setT((prev) => {
      const next = prev + (dt * speed * (t1 - t0)) / seconds;
      if (next >= t1) {
        setPlaying(false);
        return t1;
      }
      return next;
    });
  });
  const toggle = () => {
    if (!playing && t >= t1 - 1e-9) setT(t0);
    setPlaying((p) => !p);
  };
  const scrub = (value: number) => {
    setPlaying(false);
    setT(value);
  };
  return { t, setT, scrub, playing, setPlaying, toggle, speed, setSpeed };
}
