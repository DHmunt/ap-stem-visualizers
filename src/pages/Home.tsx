import { useEffect, useState } from 'react';
import { getModule, modules, sections } from '../modules/registry';
import { roles, type Role } from '../theme';
import { topicNumber } from '../components/ModuleLayout';
import { CHECKLIST_KEY, CHECKLIST_RESET_EVENT } from '../components/TopBar';
import { Connections } from './Connections';
import styles from './Home.module.css';

function readChecklist(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(CHECKLIST_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

/** Which "you should be able to" items the student has ticked, kept in this browser only. */
function useChecklist() {
  const [done, setDone] = useState<Record<string, boolean>>(readChecklist);
  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_KEY, JSON.stringify(done));
    } catch {
      // Storage can be unavailable; ticking still works for this visit.
    }
  }, [done]);
  useEffect(() => {
    const onReset = () => setDone({});
    window.addEventListener(CHECKLIST_RESET_EVENT, onReset);
    return () => window.removeEventListener(CHECKLIST_RESET_EVENT, onReset);
  }, []);
  return { done, toggle: (key: string) => setDone((d) => ({ ...d, [key]: !d[key] })) };
}

const COLOR_KEY: { role: Role; label: string }[] = [
  { role: 'f', label: 'The function f' },
  { role: 'rate', label: 'Rate, slope, derivative' },
  { role: 'area', label: 'Area, integral, accumulation' },
  { role: 'negArea', label: 'Negative signed area' },
  { role: 'position', label: 'Position vector' },
  { role: 'velocity', label: 'Velocity' },
  { role: 'accel', label: 'Acceleration' },
  { role: 'area2', label: 'du, or a second area' },
];

export function Home() {
  const { done, toggle } = useChecklist();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Integration, parametric equations and vectors</h1>
        <div className={styles.headSide}>
          <p className={styles.lede}>
            Thirteen AP Calculus BC topics, each taken all the way down: what you need to understand, a figure you can drag and play,
            a prediction to test yourself, and how the exam asks about it. A color keeps one meaning on every page.
          </p>
          <a className={styles.cta} href={`#${modules[0].route}`}>
            Start with {topicNumber(modules[0].id)} Riemann sums
          </a>
        </div>
      </header>

      <Connections />

      {sections.map((section) => {
        const list = modules.filter((m) => m.section === section.id);
        const ticked = section.checklist.filter((_, i) => done[`${section.id}-${i}`]).length;
        return (
          <section key={section.id} className={styles.track} aria-labelledby={`track-${section.id}`}>
            <div className={styles.trackMain}>
              <h2 id={`track-${section.id}`} className={styles.trackTitle}>
                <span className={styles.trackLetter} aria-hidden="true">
                  {section.id}
                </span>
                {section.title}
              </h2>
              <p className={styles.intro}>{section.intro}</p>
              <ol className={styles.modules}>
                {list.map((m) => (
                  <li key={m.id}>
                    <a href={`#${m.route}`} className={styles.moduleLink}>
                      <span className={styles.moduleNumber}>{topicNumber(m.id)}</span>
                      <span className={styles.moduleText}>
                        <span className={styles.moduleTitle}>
                          {m.title}
                          {m.bcOnly ? <span className={styles.bc}>BC</span> : null}
                        </span>
                        <span className={styles.moduleQuestion}>{m.question}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>

            <div className={styles.checklist}>
              <h3 className={styles.checkTitle}>
                You should be able to
                <span className={styles.count}>
                  {ticked} of {section.checklist.length}
                </span>
              </h3>
              <ul>
                {section.checklist.map((item, i) => {
                  const key = `${section.id}-${i}`;
                  const m = getModule(item.module)!;
                  return (
                    <li key={key}>
                      <label className={styles.checkItem}>
                        <input type="checkbox" checked={!!done[key]} onChange={() => toggle(key)} />
                        <span>{item.text}</span>
                      </label>
                      <a href={`#${m.route}`} className={styles.where}>
                        {topicNumber(m.id)} {m.title}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        );
      })}

      <section className={styles.key} aria-labelledby="key-title">
        <h2 id="key-title" className={styles.keyTitle}>
          What the colors mean
        </h2>
        <ul className={styles.keyList}>
          {COLOR_KEY.map(({ role, label }) => (
            <li key={role}>
              <svg width="30" height="10" aria-hidden="true">
                <line x1="1" y1="5" x2="29" y2="5" stroke={roles[role].stroke} strokeWidth="3" />
              </svg>
              {label}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
