import { useId, useState, type ReactNode } from 'react';
import styles from './PredictPrompt.module.css';

interface Option {
  id: string;
  label: ReactNode;
}

interface PredictPromptProps {
  question: ReactNode;
  options: Option[];
  correct: string;
  explanation: ReactNode;
  /** What to do in the model to check the answer, shown after revealing. */
  checkHint?: ReactNode;
  /** Puts the model into the example's starting state and hides the answer there. */
  onSetup: () => void;
  /** Lets the model show the result again. */
  onReveal: () => void;
}

type Phase = 'idle' | 'predicting' | 'revealed';

/**
 * Asks the student to commit to a prediction before the model shows the
 * result. "Load this example" sets up the model; "Check" reveals.
 */
export function PredictPrompt({ question, options, correct, explanation, checkHint, onSetup, onReveal }: PredictPromptProps) {
  const name = useId();
  const [phase, setPhase] = useState<Phase>('idle');
  const [choice, setChoice] = useState<string | null>(null);

  const start = () => {
    setChoice(null);
    setPhase('predicting');
    onSetup();
  };

  const check = () => {
    if (!choice) return;
    setPhase('revealed');
    onReveal();
  };

  const right = choice === correct;
  const correctLabel = options.find((o) => o.id === correct)?.label;

  return (
    <div className={styles.box}>
      <p className={styles.question}>{question}</p>

      {phase === 'idle' ? (
        <button type="button" className={styles.primary} onClick={start}>
          Load this example
        </button>
      ) : (
        <fieldset className={styles.options} disabled={phase === 'revealed'}>
          <legend className={styles.visuallyHidden}>Your prediction</legend>
          {options.map((opt) => (
            <label key={opt.id} className={`${styles.option} ${choice === opt.id ? styles.chosen : ''}`}>
              <input type="radio" name={name} value={opt.id} checked={choice === opt.id} onChange={() => setChoice(opt.id)} />
              <span>{opt.label}</span>
            </label>
          ))}
        </fieldset>
      )}

      {phase === 'predicting' ? (
        <button type="button" className={styles.primary} onClick={check} disabled={!choice}>
          {choice ? 'Check my prediction' : 'Choose an answer to check it'}
        </button>
      ) : null}

      {phase === 'revealed' ? (
        <div className={styles.result} role="status">
          <p className={styles.verdict}>
            {right ? 'Your prediction was right.' : <>Not this time. The answer is {correctLabel}.</>}
          </p>
          <p>{explanation}</p>
          {checkHint ? <p className={styles.hint}>{checkHint}</p> : null}
          <button type="button" className={styles.secondary} onClick={start}>
            Try it again
          </button>
        </div>
      ) : null}
    </div>
  );
}
