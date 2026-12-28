import { useId, useState, type FormEvent } from 'react';
import { parseFunction } from '../math/parse';
import type { Curve } from '../math/parametric';
import styles from './FunctionInput.module.css';

interface ParametricInputProps {
  onUse: (curve: { r: Curve; label: string; t0: number; t1: number }) => void;
  /** Names for the two components, e.g. x(t) and y(t), or v₁(t) and v₂(t). */
  names?: [string, string];
}

/** Two boxes for typing x(t) and y(t), plus the t-interval, parsed safely with mathjs. */
export function ParametricInput({ onUse, names = ['x(t)', 'y(t)'] }: ParametricInputProps) {
  const id = useId();
  const [xs, setXs] = useState('');
  const [ys, setYs] = useState('');
  const [t0, setT0] = useState('0');
  const [t1, setT1] = useState('6.28');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const px = parseFunction(xs, ['t']);
    if (!px.ok) return setError(`${names[0]}: ${px.error}`);
    const py = parseFunction(ys, ['t']);
    if (!py.ok) return setError(`${names[1]}: ${py.error}`);
    const a = parseFunction(t0, ['t']);
    const b = parseFunction(t1, ['t']);
    const start = a.ok ? a.fn(0) : NaN;
    const end = b.ok ? b.fn(0) : NaN;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return setError('Give a t-interval with the end after the start, such as 0 to 2pi.');
    }
    setError(null);
    onUse({ r: (t) => [px.fn(t), py.fn(t)], label: `⟨${xs}, ${ys}⟩`, t0: start, t1: end });
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.line}>
        <label htmlFor={`${id}-x`} className={styles.prefix}>
          {names[0]} =
        </label>
        <input id={`${id}-x`} className={styles.input} value={xs} onChange={(e) => setXs(e.target.value)} placeholder="e.g. t^2" autoComplete="off" spellCheck={false} />
        <label htmlFor={`${id}-y`} className={styles.prefix}>
          {names[1]} =
        </label>
        <input id={`${id}-y`} className={styles.input} value={ys} onChange={(e) => setYs(e.target.value)} placeholder="e.g. t^3 - 3t" autoComplete="off" spellCheck={false} />
      </div>
      <div className={styles.line} style={{ marginTop: 8 }}>
        <label htmlFor={`${id}-a`} className={styles.prefix}>
          t from
        </label>
        <input id={`${id}-a`} className={styles.input} style={{ flex: '0 1 90px' }} value={t0} onChange={(e) => setT0(e.target.value)} />
        <label htmlFor={`${id}-b`} className={styles.prefix}>
          to
        </label>
        <input id={`${id}-b`} className={styles.input} style={{ flex: '0 1 90px' }} value={t1} onChange={(e) => setT1(e.target.value)} />
        <button type="submit" className={styles.button}>
          Use this curve
        </button>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        <p className={styles.hint}>Use t as the variable. You can write pi, e.g. t from 0 to 2pi.</p>
      )}
    </form>
  );
}
