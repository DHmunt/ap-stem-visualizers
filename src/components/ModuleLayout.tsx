import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getModule, getSection } from '../modules/registry';
import { ConceptLinks } from './ConceptLinks';
import styles from './ModuleLayout.module.css';

interface ModuleLayoutProps {
  /** Registry id, e.g. "I1". The page title comes from the registry's question. */
  id: string;
  /** The interactive model, with its controls and readouts. */
  model: ReactNode;
  /** Everything to understand about the topic, one idea per item. */
  keyIdeas: ReactNode[];
  /** Two to four guided prompts, each tied to an action in the model. */
  notice: ReactNode[];
  /** A PredictPrompt. */
  predict: ReactNode;
  /** A FormulaLink. */
  math: ReactNode;
  /** One wrong idea and the interaction that disproves it. */
  misconception: { claim: ReactNode; disproof: ReactNode };
  /** How the AP exam asks about this, and what costs points. */
  onTheExam: ReactNode[];
}

/** "I4" is printed as "I.4", the way a textbook numbers its sections. */
export const topicNumber = (id: string) => id.replace(/^([A-Z])(\d+)$/, '$1.$2');

/** Keeps the model in view while scrolling the notes, but only if it fits the window. */
function useStickyIfFits() {
  const ref = useRef<HTMLElement>(null);
  const [fits, setFits] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setFits(el.offsetHeight + 24 <= window.innerHeight);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    window.addEventListener('resize', check);
    check();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', check);
    };
  }, []);
  return { ref, fits };
}

/** The page every module uses, with its parts in a fixed order. */
export function ModuleLayout({ id, model, keyIdeas, notice, predict, math, misconception, onTheExam }: ModuleLayoutProps) {
  const entry = getModule(id);
  if (!entry) throw new Error(`Unknown module ${id}`);
  const section = getSection(entry.section);
  const { ref, fits } = useStickyIfFits();

  return (
    <article className={styles.page} data-module={entry.id}>
      <nav aria-label="Breadcrumb" className={styles.crumbs}>
        <a href="#home">All topics</a>
        <span aria-hidden="true">/</span>
        <span>{section.title}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">
          {topicNumber(entry.id)} {entry.title}
        </span>
        {entry.bcOnly ? (
          <span className={styles.badge} title="BC-only topic">
            BC
          </span>
        ) : null}
      </nav>

      <div className={styles.head}>
        <span className={styles.number} aria-hidden="true">
          {topicNumber(entry.id)}
        </span>
        <h1 className={styles.question} data-part="question">
          {entry.question}
        </h1>
      </div>

      <div className={styles.bench}>
        <section
          ref={ref}
          className={`${styles.model} ${fits ? styles.sticky : ''}`}
          data-part="model"
          aria-label="Interactive model"
        >
          {model}
        </section>

        <div className={styles.notes}>
          <section data-part="ideas" className={styles.part}>
            <h2>What you need to understand</h2>
            <ul className={styles.ideas}>
              {keyIdeas.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>

          <section data-part="notice" className={styles.part}>
            <h2>Try this in the model</h2>
            <ul className={styles.notice}>
              {notice.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>

          <section data-part="predict" className={styles.part}>
            <h2>Predict, then check</h2>
            {predict}
          </section>

          <section data-part="math" className={styles.part}>
            <h2>The math, connected</h2>
            {math}
          </section>

          <section data-part="misconception" className={styles.part}>
            <h2>A common misconception</h2>
            <div className={styles.error}>
              <p className={styles.claim}>{misconception.claim}</p>
              <p>{misconception.disproof}</p>
            </div>
          </section>

          <section data-part="exam" className={styles.part}>
            <h2>On the AP exam</h2>
            <ul className={styles.notice}>
              {onTheExam.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <footer data-part="links" className={styles.links}>
        <ConceptLinks module={entry} />
      </footer>
    </article>
  );
}
