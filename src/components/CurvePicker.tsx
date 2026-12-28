import { useId, useState } from 'react';
import type { Curve } from '../math/parametric';
import { ParametricInput } from './ParametricInput';
import styles from './FunctionPicker.module.css';

interface Choice {
  id: string;
  label: string;
}

interface CurvePickerProps<T extends Choice> {
  presets: T[];
  current: T;
  onPick: (choice: T) => void;
  onReset: () => void;
  onCustom: (curve: { r: Curve; label: string; t0: number; t1: number }) => void;
  names?: [string, string];
  label?: string;
}

/** Preset dropdown, Reset, and a fold-out box for typing your own x(t) and y(t). */
export function CurvePicker<T extends Choice>({ presets, current, onPick, onReset, onCustom, names, label = 'Curve' }: CurvePickerProps<T>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const isPreset = presets.some((p) => p.id === current.id);
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={isPreset ? current.id : 'custom'}
        onChange={(e) => {
          const next = presets.find((p) => p.id === e.target.value);
          if (next) onPick(next);
        }}
      >
        {presets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
        {isPreset ? null : <option value="custom">{current.label}</option>}
      </select>
      <button type="button" className={styles.button} onClick={onReset}>
        Reset
      </button>
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide your own curve' : 'Your own curve'}
      </button>
      {open ? (
        <div className={styles.panel}>
          <ParametricInput onUse={onCustom} names={names} />
        </div>
      ) : null}
    </div>
  );
}
