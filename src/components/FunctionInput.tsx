import { useId, useState, type FormEvent } from 'react';
import { parseFunction, type ParseResult } from '../math/parse';
import styles from './FunctionInput.module.css';

interface FunctionInputProps {
  /** Allowed variable names; the first is the one suggested to the student. */
  variables?: string[];
  /** Called with a successfully parsed function. */
  onUse: (result: Extract<ParseResult, { ok: true }>) => void;
  placeholder?: string;
}

/** A text box for typing your own function, parsed safely with mathjs. */
export function FunctionInput({ variables = ['x'], onUse, placeholder }: FunctionInputProps) {
  const inputId = useId();
  const errorId = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = parseFunction(text, variables);
    if (result.ok) {
      setError(null);
      onUse(result);
    } else {
      setError(result.error);
    }
  };

  const v = variables[0];
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label htmlFor={inputId} className={styles.label}>
        Your own f({v})
      </label>
      <div className={styles.line}>
        <span className={styles.prefix} aria-hidden="true">
          f({v}) =
        </span>
        <input
          id={inputId}
          className={styles.input}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={text}
          placeholder={placeholder ?? `e.g. ${v}^3 - 2${v}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className={styles.button}>
          Use this function
        </button>
      </div>
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        <p className={styles.hint}>
          Use ^ for powers and write functions like sin({v}), sqrt({v}), e^{v}, ln({v}).
        </p>
      )}
    </form>
  );
}
