import { useId, useState } from 'react';
import type { ParseResult } from '../math/parse';
import { FunctionInput } from './FunctionInput';
import styles from './FunctionPicker.module.css';

interface Choice {
  id: string;
  label: string;
}

interface FunctionPickerProps<T extends Choice> {
  presets: T[];
  current: T;
  onPick: (choice: T) => void;
  onReset: () => void;
  /** Variables the custom-function box accepts. */
  variables?: string[];
  onCustom: (result: Extract<ParseResult, { ok: true }>) => void;
}

/** Preset dropdown, Reset, and a fold-out box for typing your own function. */
export function FunctionPicker<T extends Choice>({ presets, current, onPick, onReset, variables, onCustom }: FunctionPickerProps<T>) {
  const id = useId();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const isPreset = presets.some((p) => p.id === current.id);
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.label}>
        Function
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
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Hide your own function' : 'Your own function'}
      </button>
      {open ? (
        <div id={panelId} className={styles.panel}>
          <FunctionInput variables={variables} onUse={onCustom} />
        </div>
      ) : null}
    </div>
  );
}
