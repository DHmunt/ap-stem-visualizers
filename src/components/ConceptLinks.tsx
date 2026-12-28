import { getModule, type ModuleEntry } from '../modules/registry';
import styles from './ConceptLinks.module.css';

function LinkList({ ids, empty }: { ids: string[]; empty: string }) {
  if (ids.length === 0) return <p className={styles.empty}>{empty}</p>;
  return (
    <ul className={styles.list}>
      {ids.map((id) => {
        const m = getModule(id)!;
        return (
          <li key={id}>
            <a href={`#${m.route}`} className={styles.link}>
              <span>{m.title}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** "Builds on" and "Leads to" links, generated from the registry. */
export function ConceptLinks({ module }: { module: ModuleEntry }) {
  return (
    <div className={styles.grid}>
      <div>
        <h2 className={styles.heading}>Builds on</h2>
        <LinkList ids={module.prerequisites} empty="Nothing here. This is a starting point." />
      </div>
      <div>
        <h2 className={styles.heading}>Leads to</h2>
        <LinkList ids={module.leadsTo} empty="This is the end of its track." />
      </div>
    </div>
  );
}
