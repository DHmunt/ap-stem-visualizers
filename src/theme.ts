/**
 * The app's color language. Each color means one thing everywhere, so a
 * student can carry a meaning from one module to the next. Interface chrome
 * is ink only; color is reserved for math. Every colored element also carries
 * a label, and the hues are spread across lightness so they stay apart for
 * common color-vision differences.
 *
 * There are two palettes, night and paper. `roles` and `ink` are live objects:
 * `applyPalette` rewrites them in place, and the app remounts the open page so
 * every graph, diagram and 3D scene redraws in the new colors.
 */
export type Mode = 'dark' | 'light';

interface RoleColors {
  stroke: string;
  /** A shade that reads at AA contrast as text on the page background. */
  text: string;
}

const ROLE_LABELS = {
  f: 'the function f',
  rate: 'rate, slope or derivative',
  area: 'accumulated area, integral or A(x)',
  negArea: 'negative signed area',
  position: 'position vector',
  velocity: 'velocity',
  accel: 'acceleration',
  g: 'a second curve, g',
  area2: 'a second area being compared',
} as const;

export type Role = keyof typeof ROLE_LABELS;

const ROLE_COLORS: Record<Mode, Record<Role, RoleColors>> = {
  dark: {
    f: { stroke: '#6DB3FF', text: '#8CC4FF' },
    rate: { stroke: '#4CC990', text: '#6FD8A6' },
    area: { stroke: '#E8A33D', text: '#F0B860' },
    negArea: { stroke: '#EF78B6', text: '#F59ACB' },
    position: { stroke: '#E8E6E1', text: '#E8E6E1' },
    velocity: { stroke: '#FF6B72', text: '#FF8C91' },
    accel: { stroke: '#B59CFF', text: '#C8B5FF' },
    g: { stroke: '#9AA4B2', text: '#B3BCC8' },
    area2: { stroke: '#3CC6C6', text: '#66D6D6' },
  },
  light: {
    f: { stroke: '#0B4F8A', text: '#0B4F8A' },
    rate: { stroke: '#17804C', text: '#136B40' },
    area: { stroke: '#C26A0A', text: '#9A5508' },
    negArea: { stroke: '#B0306F', text: '#9C2862' },
    position: { stroke: '#10131A', text: '#10131A' },
    velocity: { stroke: '#C1121F', text: '#B0101C' },
    accel: { stroke: '#6A3FC1', text: '#5C35A8' },
    g: { stroke: '#5F6877', text: '#545B68' },
    area2: { stroke: '#0F7C7C', text: '#0C6A6A' },
  },
};

/** Interface colors: night (the default) and paper. */
const INK: Record<Mode, Record<'ink' | 'muted' | 'rule' | 'faint' | 'paper' | 'panel' | 'wash' | 'plot' | 'danger' | 'trace', string>> = {
  dark: {
    ink: '#E8E6E1',
    muted: '#A3A9B3',
    rule: '#2B313A',
    faint: '#1C222B',
    paper: '#0F1217',
    panel: '#151A21',
    wash: '#1F2630',
    plot: '#0F1217',
    danger: '#FF8C91',
    /** The faint full path a moving point travels along. */
    trace: '#5C6470',
  },
  light: {
    ink: '#10131A',
    muted: '#545B68',
    rule: '#D8DBE1',
    faint: '#ECEEF1',
    paper: '#FFFFFF',
    panel: '#F4F5F7',
    wash: '#E9ECF0',
    plot: '#FFFFFF',
    danger: '#B0101C',
    trace: '#B3B9C3',
  },
};

export const roles = Object.fromEntries(
  (Object.keys(ROLE_LABELS) as Role[]).map((r) => [r, { label: ROLE_LABELS[r], ...ROLE_COLORS.dark[r] }]),
) as Record<Role, { label: string } & RoleColors>;

export const ink = { ...INK.dark };

let current: Mode = 'dark';

/** The palette the live objects hold right now. */
export function currentMode(): Mode {
  return current;
}

/** Rewrites `roles` and `ink` in place and returns the CSS custom properties for the page. */
export function applyPalette(mode: Mode): Record<string, string> {
  current = mode;
  for (const r of Object.keys(ROLE_LABELS) as Role[]) Object.assign(roles[r], ROLE_COLORS[mode][r]);
  Object.assign(ink, INK[mode]);
  return themeCssVars();
}

/** CSS custom properties, set on the root element, so stylesheets share the same values. */
export function themeCssVars(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(ink)) vars[`--${name}`] = value;
  for (const [name, role] of Object.entries(roles)) {
    vars[`--c-${name}`] = role.stroke;
    vars[`--t-${name}`] = role.text;
  }
  return vars;
}
