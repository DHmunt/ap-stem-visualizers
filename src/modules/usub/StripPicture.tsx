import { Line, Plot, Polygon } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, Readout, Readouts, Segmented, Slider } from '../../components/controls';
import type { FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { Tex } from '../../components/Tex';
import { useFitHeight } from '../../components/useFitHeight';
import { fitRange, fmt, integrate, signedRegions, type Fn } from '../../math';
import { ink, roles } from '../../theme';
import styles from '../../components/shared.module.css';

/* ---------------- u-substitution ---------------- */

export interface USub {
  id: string;
  label: string;
  g: Fn;
  gp: Fn;
  f: Fn;
  a: number;
  b: number;
  tex: string;
  uName: string;
}

export const USUBS: USub[] = [
  {
    id: 'exp', label: '\\int_0^1 2x\\,e^{x^2}\\,dx', g: (x) => x * x, gp: (x) => 2 * x, f: Math.exp, a: 0, b: 1, uName: 'u = x²',
    tex: '\\int_0^1 e^{\\htmlClass{term-g}{x^2}}\\,\\htmlClass{term-du}{2x\\,dx} = \\int_{\\htmlClass{term-lim}{0}}^{\\htmlClass{term-lim}{1}} e^{\\htmlClass{term-g}{u}}\\,\\htmlClass{term-du}{du}',
  },
  {
    id: 'trig', label: '\\int_0^{\\pi/2} \\sin x\\cos x\\,dx', g: Math.sin, gp: Math.cos, f: (u) => u, a: 0, b: Math.PI / 2, uName: 'u = sin x',
    tex: '\\int_0^{\\pi/2} \\htmlClass{term-g}{\\sin x}\\,\\htmlClass{term-du}{\\cos x\\,dx} = \\int_{\\htmlClass{term-lim}{0}}^{\\htmlClass{term-lim}{1}} \\htmlClass{term-g}{u}\\,\\htmlClass{term-du}{du}',
  },
  {
    id: 'log', label: '\\int_0^2 \\frac{x}{1+x^2}\\,dx', g: (x) => 1 + x * x, gp: (x) => 2 * x, f: (u) => 1 / (2 * u), a: 0, b: 2, uName: 'u = 1 + x²',
    tex: '\\int_0^2 \\frac{1}{2(\\htmlClass{term-g}{1+x^2})}\\,\\htmlClass{term-du}{2x\\,dx} = \\int_{\\htmlClass{term-lim}{1}}^{\\htmlClass{term-lim}{5}} \\frac{1}{2\\htmlClass{term-g}{u}}\\,\\htmlClass{term-du}{du}',
  },
];

export const USUB_TERMS: FormulaTerm[] = [
  { key: 'g', role: 'f', tex: 'u = g(x)', text: 'The inside function becomes the new variable.' },
  { key: 'du', role: 'area2', tex: 'du = g′(x)\\,dx', text: 'Each strip’s width: dx in x becomes du = g′(x)·dx in u. That is the highlighted strip.' },
  { key: 'lim', role: 'area', tex: 'g(a),\\ g(b)', text: 'The limits move too: the area in u lives between g(a) and g(b).' },
];

export function UPanel({ hiding, pick, setPick }: { hiding: boolean; pick: string; setPick: (id: string) => void }) {
  const { active } = useHighlight();
  const [n, setN] = useState(8);
  const [k, setK] = useState(3);
  const p = USUBS.find((u) => u.id === pick)!;
  const height = useFitHeight({ ideal: 200, min: 150, reserve: 470, count: 2 });
  const integrandX = useMemo<Fn>(() => (x) => p.f(p.g(x)) * p.gp(x), [p]);
  const xs = useMemo(() => Array.from({ length: n + 1 }, (_, i) => p.a + ((p.b - p.a) * i) / n), [p, n]);
  const us = xs.map(p.g);
  const kk = Math.min(k, n - 1);
  const padX = (p.b - p.a) * 0.15;
  const ua = p.g(p.a);
  const ub = p.g(p.b);
  const padU = (ub - ua) * 0.15;
  const yX = useMemo(() => fitRange(integrandX, p.a, p.b), [integrandX, p]);
  const yU = useMemo(() => fitRange(p.f, ua, ub), [p, ua, ub]);
  const stripX = integrate(integrandX, xs[kk], xs[kk + 1]);
  const stripU = integrate(p.f, us[kk], us[kk + 1]);
  const totalX = integrate(integrandX, p.a, p.b);
  const totalU = integrate(p.f, ua, ub);

  const strips = (fn: Fn, edges: number[]) =>
    edges.slice(0, -1).map((lo, i) => {
      const r = signedRegions(fn, lo, edges[i + 1], 24);
      const color = i % 2 ? roles.area2.stroke : roles.area.stroke;
      const strong = i === kk || active === 'du';
      return [...r.adds, ...r.subtracts].map((pts, j) => (
        <Polygon key={`${i}-${j}`} points={pts} color={color} fillOpacity={i === kk ? 0.75 : strong ? 0.5 : 0.3} weight={i === kk ? 2 : 0.5} />
      ));
    });

  return (
    <>
      <ControlRow>
        <Segmented label="Integral" value={pick} options={USUBS.map((u) => ({ value: u.id, label: <Tex tex={u.label} /> }))} onChange={(v) => { setPick(v); }} />
      </ControlRow>
      <div className={styles.panelLabel}>
        In x: the area under <span style={{ color: roles.f.text }}>f(g(x))·g′(x)</span> from {fmt(p.a, 3)} to {fmt(p.b, 3)}, cut into {n} equal strips
      </div>
      <Graph x={[p.a - padX, p.b + padX]} y={yX} height={height} label={`Integrand in x, cut into ${n} strips.`}>
        {strips(integrandX, xs)}
        <Plot.OfX y={integrandX} color={roles.f.stroke} weight={3} />
      </Graph>
      <div className={styles.panelLabel}>
        In u ({p.uName}): the area under <span style={{ color: roles.f.text }}>f(u)</span> from g(a) = {fmt(ua, 3)} to g(b) = {fmt(ub, 3)}. Same strips, reshaped.
      </div>
      {hiding ? (
        <div className={styles.hidden} style={{ height }}>Make your prediction first: where does the area in u start and end?</div>
      ) : (
        <Graph x={[Math.min(ua, 0) - padU, ub + padU]} y={yU} height={height} xName="u" label="Integrand in u.">
          {strips(p.f, us)}
          <Plot.OfX y={p.f} color={roles.f.stroke} weight={3} />
          {[ua, ub].map((u, i) => (
            <Line.Segment key={i} point1={[u, yU[0]]} point2={[u, yU[1]]} color={active === 'lim' ? ink.ink : ink.muted} weight={active === 'lim' ? 3 : 1} style="dashed" />
          ))}
        </Graph>
      )}
      <ControlRow>
        <Slider label="Strips" value={n} min={2} max={40} step={1} onChange={(v) => { setN(v); setK((old) => Math.min(old, v - 1)); }} format={(v) => `${v}`} />
        <Slider label="Highlighted strip" value={kk + 1} min={1} max={n} step={1} onChange={(v) => setK(v - 1)} format={(v) => `${v}`} highlightKey="du" />
      </ControlRow>
      <Readouts>
        <Readout label="Strip width in x" value={fmt(xs[kk + 1] - xs[kk])} note="dx: every strip the same" />
        <Readout label="Strip width in u" value={hiding ? '?' : fmt(us[kk + 1] - us[kk])} role="area2" note="du ≈ g′(x)·dx" />
        <Readout label="Strip area in x and in u" value={`${fmt(stripX)} = ${hiding ? '?' : fmt(stripU)}`} role="area" />
        <Readout label="Whole integral, both ways" value={`${fmt(totalX)} = ${hiding ? '?' : fmt(totalU)}`} role="area" />
      </Readouts>
    </>
  );
}

