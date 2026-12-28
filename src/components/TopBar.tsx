import { useEffect, useRef, useState } from 'react';
import { useSettings, type Settings } from '../settings';
import { Segmented } from './controls';
import styles from './TopBar.module.css';

export const CHECKLIST_KEY = 'calc-visualizer-checklist';
export const CHECKLIST_RESET_EVENT = 'calc-visualizer-checklist-reset';

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { settings, update, reset } = useSettings();
  const [cleared, setCleared] = useState(false);

  const clearProgress = () => {
    try {
      window.localStorage.removeItem(CHECKLIST_KEY);
    } catch {
      // Nothing saved to clear.
    }
    window.dispatchEvent(new Event(CHECKLIST_RESET_EVENT));
    setCleared(true);
  };

  return (
    <div className={styles.panel} role="dialog" aria-label="Settings">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Settings</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close settings">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
      </div>

      <Segmented<Settings['theme']>
        label="Theme"
        value={settings.theme}
        options={[
          { value: 'dark', label: 'Dark' },
          { value: 'light', label: 'Light' },
          { value: 'system', label: 'Match device' },
        ]}
        onChange={(theme) => update({ theme })}
      />
      <Segmented<Settings['textSize']>
        label="Text size"
        value={settings.textSize}
        options={[
          { value: 'small', label: 'Smaller' },
          { value: 'default', label: 'Default' },
          { value: 'large', label: 'Larger' },
        ]}
        onChange={(textSize) => update({ textSize })}
      />
      <Segmented<'on' | 'off'>
        label="Grid lines on graphs"
        value={settings.grid ? 'on' : 'off'}
        options={[
          { value: 'on', label: 'Show' },
          { value: 'off', label: 'Hide' },
        ]}
        onChange={(v) => update({ grid: v === 'on' })}
      />
      <Segmented<Settings['motion']>
        label="Animation"
        value={settings.motion}
        options={[
          { value: 'system', label: 'Match device' },
          { value: 'reduce', label: 'Reduce' },
        ]}
        onChange={(motion) => update({ motion })}
      />

      <div className={styles.actions}>
        <button type="button" className={styles.action} onClick={clearProgress}>
          {cleared ? 'Checklist cleared' : 'Clear checklist progress'}
        </button>
        <button type="button" className={styles.action} onClick={reset}>
          Restore default settings
        </button>
      </div>
      <p className={styles.small}>Settings and checklist progress stay in this browser.</p>
    </div>
  );
}

/** The bar across every page: the title back to the topic list, and the settings panel. */
export function TopBar({ onHome }: { onHome: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <a href="#home" className={styles.mark} aria-current={onHome ? 'page' : undefined}>
          <svg className={styles.glyph} width="16" height="26" viewBox="0 0 16 26" aria-hidden="true">
            <path d="M12.5 3.2c-.6-1.4-2.6-1.6-3.6-.2-.9 1.2-1.1 3.6-1.3 7.4-.3 5.9-.5 10.6-2.2 12.4-1 1-2.6.9-3.2-.3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <span>AP Calculus BC</span>
        </a>
        <nav className={styles.links} aria-label="Main">
          <a href="#home" aria-current={onHome ? 'page' : undefined}>
            All topics
          </a>
        </nav>
        <div className={styles.settingsWrap} ref={wrap}>
          <button
            ref={button}
            type="button"
            className={styles.settingsButton}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 4h7M13 4h1M2 12h1M7 12h7" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="11" cy="4" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="5" cy="12" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            Settings
          </button>
          {open ? <SettingsPanel onClose={() => setOpen(false)} /> : null}
        </div>
      </div>
    </header>
  );
}
