import katex from 'katex';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { roles, type Role } from '../theme';
import { useHighlight } from './highlight';
import styles from './FormulaLink.module.css';

export interface FormulaTerm {
  /** Matches \htmlClass{term-KEY}{...} in the formula and the highlight key used by the visual. */
  key: string;
  role?: Role;
  /** The term on its own, for the legend. */
  tex: string;
  /** What the term means in the picture. */
  text: ReactNode;
}

interface FormulaLinkProps {
  tex: string;
  terms: FormulaTerm[];
  caption?: ReactNode;
}

function render(tex: string, displayMode: boolean) {
  return katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
    trust: (ctx) => ctx.command === '\\htmlClass',
  });
}

/**
 * A formula whose terms are color-matched to the picture. Hovering a term in
 * the formula, or hovering or focusing its row in the legend, lights up the
 * part of the model it describes.
 */
export function FormulaLink({ tex, terms, caption }: FormulaLinkProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { active, setActive } = useHighlight();
  const html = useMemo(() => render(tex, true), [tex]);
  const legend = useMemo(() => terms.map((t) => render(t.tex, false)), [terms]);

  // Color each term and wire hover on the formula itself.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const cleanups: (() => void)[] = [];
    for (const term of terms) {
      root.querySelectorAll<HTMLElement>(`.term-${term.key}`).forEach((el) => {
        el.style.color = term.role ? roles[term.role].text : '';
        el.classList.add(styles.term);
        const on = () => setActive(term.key);
        const off = () => setActive(null);
        el.addEventListener('mouseenter', on);
        el.addEventListener('mouseleave', off);
        cleanups.push(() => {
          el.removeEventListener('mouseenter', on);
          el.removeEventListener('mouseleave', off);
        });
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [html, terms, setActive]);

  // Show which term is lit.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>(`.${styles.term}`).forEach((el) => el.classList.remove(styles.termLit));
    if (active) root.querySelectorAll<HTMLElement>(`.term-${active}`).forEach((el) => el.classList.add(styles.termLit));
  }, [active, html]);

  return (
    <div className={styles.wrap}>
      <div ref={ref} className={styles.formula} dangerouslySetInnerHTML={{ __html: html }} />
      <ul className={styles.legend}>
        {terms.map((term, i) => (
          <li key={term.key}>
            <button
              type="button"
              className={`${styles.legendItem} ${active === term.key ? styles.legendLit : ''}`}
              onMouseEnter={() => setActive(term.key)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(term.key)}
              onBlur={() => setActive(null)}
            >
              <span
                className={styles.legendTex}
                style={{ color: term.role ? roles[term.role].text : undefined }}
                dangerouslySetInnerHTML={{ __html: legend[i] }}
              />
              <span className={styles.legendText}>{term.text}</span>
            </button>
          </li>
        ))}
      </ul>
      {caption ? <p className={styles.caption}>{caption}</p> : null}
    </div>
  );
}
