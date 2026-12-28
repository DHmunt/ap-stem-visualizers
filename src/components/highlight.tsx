import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

/**
 * Links a term in a formula to the part of the picture it describes.
 * FormulaLink sets the active key on hover or focus; visuals read it and
 * draw the matching element more strongly.
 */
interface HighlightValue {
  active: string | null;
  setActive: (key: string | null) => void;
}

const HighlightContext = createContext<HighlightValue>({ active: null, setActive: () => {} });

export function HighlightProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  const value = useMemo(() => ({ active, setActive }), [active]);
  return <HighlightContext.Provider value={value}>{children}</HighlightContext.Provider>;
}

export function useHighlight() {
  return useContext(HighlightContext);
}

/** True when `key` is the highlighted term. */
export function useIsHighlighted(key: string): boolean {
  return useContext(HighlightContext).active === key;
}
