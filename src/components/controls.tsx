import { useEffect, useId, useRef, type ReactNode } from 'react';
import { fmt } from '../math/format';
import { roles, type Role } from '../theme';
import { useIsHighlighted } from './highlight';
import styles from './controls.module.css';

/* ---------- Slider ---------- */

interface SliderProps {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** Formats the live value; defaults to fmt. */
  format?: (value: number) => string;
  /** Highlight key: when this term is hovered in a formula, the slider is outlined. */
  highlightKey?: string;
}

export function Slider({ label, value, min, max, step = 1, onChange, format = (v) => fmt(v, 3), highlightKey }: SliderProps) {
  const id = useId();
  const lit = useIsHighlighted(highlightKey ?? '\u0000');
  return (
    <div className={`${styles.slider} ${lit ? styles.lit : ''}`}>
      <label htmlFor={id} className={styles.sliderLabel}>
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output htmlFor={id} className={styles.sliderValue}>
        {format(value)}
      </output>
    </div>
  );
}

/* ---------- Segmented choice (native radios, so arrow keys work) ---------- */

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={styles.segmented}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.segments}>
        {options.map((opt) => (
          <label key={opt.value} className={`${styles.segment} ${opt.value === value ? styles.on : ''}`}>
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={opt.value === value}
              onChange={() => onChange(opt.value)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ---------- Play / pause with speed ---------- */

/** Calls onTick(dtSeconds) every animation frame while `running` is true. */
export function useAnimationFrame(running: boolean, onTick: (dt: number) => void) {
  const tick = useRef(onTick);
  tick.current = onTick;
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      tick.current(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [running]);
}

interface PlayPauseProps {
  playing: boolean;
  onToggle: () => void;
  speed: number;
  onSpeed: (speed: number) => void;
  playLabel?: string;
}

const SPEEDS = [0.5, 1, 2];

export function PlayPause({ playing, onToggle, speed, onSpeed, playLabel = 'Play' }: PlayPauseProps) {
  const id = useId();
  return (
    <div className={styles.play}>
      <button type="button" className={styles.button} onClick={onToggle} aria-pressed={playing}>
        {playing ? 'Pause' : playLabel}
      </button>
      <label htmlFor={id} className={styles.speedLabel}>
        Speed
      </label>
      <select id={id} className={styles.select} value={speed} onChange={(e) => onSpeed(Number(e.target.value))}>
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}×
          </option>
        ))}
      </select>
    </div>
  );
}

/* ---------- Buttons ---------- */

export function Button({ children, onClick, quiet }: { children: ReactNode; onClick: () => void; quiet?: boolean }) {
  return (
    <button type="button" className={`${styles.button} ${quiet ? styles.quiet : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}

/* ---------- Readouts ---------- */

export function Readouts({ children }: { children: ReactNode }) {
  return <dl className={styles.readouts}>{children}</dl>;
}

interface ReadoutProps {
  label: ReactNode;
  value: ReactNode;
  role?: Role;
  note?: ReactNode;
  highlightKey?: string;
}

export function Readout({ label, value, role, note, highlightKey }: ReadoutProps) {
  const lit = useIsHighlighted(highlightKey ?? '\u0000');
  return (
    <div className={`${styles.readout} ${lit ? styles.lit : ''}`}>
      <dt>{label}</dt>
      <dd style={role ? { color: roles[role].text } : undefined}>
        <span className={styles.number}>{value}</span>
        {note ? <span className={styles.note}>{note}</span> : null}
      </dd>
    </div>
  );
}

/* ---------- Control row ---------- */

export function ControlRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}
