import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyPalette, type Mode } from './theme';

export interface Settings {
  theme: 'system' | 'dark' | 'light';
  textSize: 'small' | 'default' | 'large';
  motion: 'system' | 'reduce';
  grid: boolean;
}

export const DEFAULT_SETTINGS: Settings = { theme: 'dark', textSize: 'default', motion: 'system', grid: true };

const STORAGE_KEY = 'calc-visualizer-settings';

function load(): Settings {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function save(s: Settings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Storage can be unavailable; the settings still apply for this visit.
  }
}

function useSystemDark(): boolean {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? true);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
}

interface SettingsContextValue {
  settings: Settings;
  /** The palette in use after resolving "system". */
  mode: Mode;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const TEXT_SIZE = { small: '15px', default: '16.5px', large: '18.5px' } as const;

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);
  const systemDark = useSystemDark();
  const mode: Mode = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;

  // Apply before children render, so every graph reads the right palette on this pass.
  useMemo(() => {
    const vars = applyPalette(mode);
    const root = document.documentElement;
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    root.dataset.theme = mode;
    root.style.colorScheme = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--paper']);
  }, [mode]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = TEXT_SIZE[settings.textSize];
    root.dataset.motion = settings.motion;
    save(settings);
  }, [settings]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      mode,
      update: (patch) => setSettings((s) => ({ ...s, ...patch })),
      reset: () => setSettings(DEFAULT_SETTINGS),
    }),
    [settings, mode],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}

/** True when animations should stop: the setting says so, or the device asks for it. */
export function useReducedMotion(): boolean {
  const { settings } = useSettings();
  const [osReduce, setOsReduce] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setOsReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return settings.motion === 'reduce' || osReduce;
}
