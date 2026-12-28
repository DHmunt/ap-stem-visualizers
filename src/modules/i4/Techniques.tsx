import { Line, Plot, Point, Polygon, Text } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, Readout, Readouts, Segmented, Slider } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { Tabs } from '../../components/Tabs';
import { Tex } from '../../components/Tex';
import { useFitHeight } from '../../components/useFitHeight';
import { derivative, fmt, integrate, signedRegions, type Fn } from '../../math';
import { ink, roles } from '../../theme';
import styles from '../../components/shared.module.css';

type Tab = 'parts' | 'pf';

/* ---------------- integration by parts ---------------- */

interface Parts {
  id: string;
  label: string;
  u: Fn;
  v: Fn;
  t0: number;
  t1: number;
  choice: string;
}

const PARTS: Parts[] = [
  { id: 'ln', label: '\\int_1^e \\ln x\\,dx', u: Math.log, v: (x) => x, t0: 1, t1: Math.E, choice: 'u = ln x, dv = dx, so v = x' },
  { id: 'xcos', label: '\\int_0^{\\pi/2} x\\cos x\\,dx', u: (x) => x, v: Math.sin, t0: 0, t1: Math.PI / 2, choice: 'u = x, dv = cos x dx, so v = sin x' },
  { id: 'xexp', label: '\\int_0^1 x\\,e^x\\,dx', u: (x) => x, v: Math.exp, t0: 0, t1: 1, choice: 'u = x, dv = eˣ dx, so v = eˣ' },
];

const PARTS_TEX =
  '\\htmlClass{term-udv}{\\int u\\,dv} = \\htmlClass{term-uv}{uv\\,\\Big|} - \\htmlClass{term-vdu}{\\int v\\,du}';

const PARTS_TERMS: FormulaTerm[] = [
  { key: 'udv', role: 'area', tex: '\\int u\\,dv', text: 'The integral you want: the area between the curve and the v-axis.' },
  { key: 'vdu', role: 'area2', tex: '\\int v\\,du', text: 'The integral you trade it for: the area between the curve and the u-axis.' },
  { key: 'uv', tex: 'uv\\,\\Big|', text: 'Big rectangle u·v at the end minus the small one at the start. The two areas always fill it.' },
];

function PartsPanel() {
  const { active } = useHighlight();
  const [pick, setPick] = useState(PARTS[0].id);
  const p = PARTS.find((q) => q.id === pick)!;
  const [s, setS] = useState(1);
  const height = useFitHeight({ ideal: 380, min: 260, reserve: 400 });
  const t = p.t0 + (p.t1 - p.t0) * s;
  const pts = useMemo(() => Array.from({ length: 81 }, (_, i) => p.t0 + ((t - p.t0) * i) / 80).map((q) => [p.v(q), p.u(q)] as [number, number]), [p, t]);
  const v0 = p.v(p.t0);
  const u0 = p.u(p.t0);
  const v1 = p.v(t);
  const u1 = p.u(t);
  const udv = integrate((q) => p.u(q) * derivative(p.v, q), p.t0, t);
  const vdu = integrate((q) => p.v(q) * derivative(p.u, q), p.t0, t);
  const vMax = p.v(p.t1);
  const uMax = p.u(p.t1);
  const pad = Math.max(vMax, uMax) * 0.12;
  const regionA: [number, number][] = [[v0, 0], ...pts, [v1, 0]];
  const regionB: [number, number][] = [[0, u0], ...pts, [0, u1]];

  return (
    <>
      <ControlRow>
        <Segmented label="Integral" value={pick} options={PARTS.map((q) => ({ value: q.id, label: <Tex tex={q.label} /> }))} onChange={setPick} />
      </ControlRow>
      <div className={styles.panelLabel}>
        {p.choice}. The curve is (v, u) as x goes from {fmt(p.t0, 3)} to {fmt(p.t1, 3)}.
      </div>
      <Graph x={[-pad, vMax + pad]} y={[-pad, uMax + pad]} height={height} xName="v" yName="u" equalScale label="Integration by parts picture.">
        <Polygon points={regionA} color={roles.area.stroke} fillOpacity={active === 'udv' ? 0.65 : 0.4} weight={0} />
        <Polygon points={regionB} color={roles.area2.stroke} fillOpacity={active === 'vdu' ? 0.65 : 0.4} weight={0} />
        <Polygon points={[[0, 0], [v1, 0], [v1, u1], [0, u1]]} color={ink.ink} fillOpacity={0} weight={active === 'uv' ? 3.5 : 1.5} strokeStyle="dashed" />
        {u0 !== 0 && v0 !== 0 ? <Polygon points={[[0, 0], [v0, 0], [v0, u0], [0, u0]]} color={ink.muted} fillOpacity={0.1} weight={1} /> : null}
        <Polygon points={pts} color={ink.ink} fillOpacity={0} weight={3} />
        <Point x={v1} y={u1} color={ink.ink} />
        <Text x={(v0 + v1) / 2} y={u1 * 0.2} size={16} color={roles.area.text}>∫u dv</Text>
        <Text x={v1 * 0.22} y={(u0 + u1) * 0.6} size={16} color={roles.area2.text}>∫v du</Text>
      </Graph>
      <ControlRow>
        <Slider label="Trace the curve" value={s} min={0.05} max={1} step={0.01} onChange={setS} format={(q) => `${Math.round(q * 100)}%`} />
      </ControlRow>
      <Readouts>
        <Readout label="∫u dv (wanted)" value={fmt(udv)} role="area" highlightKey="udv" />
        <Readout label="∫v du (traded for)" value={fmt(vdu)} role="area2" highlightKey="vdu" />
        <Readout label="Sum of the two areas" value={fmt(udv + vdu)} />
        <Readout label="uv at end − uv at start" value={fmt(u1 * v1 - u0 * v0)} highlightKey="uv" note="always equals the sum" />
      </Readouts>
    </>
  );
}

/* ---------------- partial fractions ---------------- */

interface PF {
  id: string;
  label: string;
  A: number;
  p: number;
  B: number;
  q: number;
  lo: number;
  hi: number;
  tex: string;
}

const PFS: PF[] = [
  { id: 'one', label: '1/(x² − 1)', A: 0.5, p: 1, B: -0.5, q: -1, lo: 2, hi: 4,
    tex: '\\htmlClass{term-whole}{\\frac{1}{(x-1)(x+1)}} = \\htmlClass{term-pa}{\\frac{1/2}{x-1}} \\htmlClass{term-pb}{- \\frac{1/2}{x+1}}' },
  { id: 'five', label: '(5x − 1)/(x² − 1)', A: 2, p: 1, B: 3, q: -1, lo: 2, hi: 4,
    tex: '\\htmlClass{term-whole}{\\frac{5x-1}{(x-1)(x+1)}} = \\htmlClass{term-pa}{\\frac{2}{x-1}} + \\htmlClass{term-pb}{\\frac{3}{x+1}}' },
  { id: 'xx', label: 'x/((x + 1)(x + 2))', A: -1, p: -1, B: 2, q: -2, lo: 0, hi: 2,
    tex: '\\htmlClass{term-whole}{\\frac{x}{(x+1)(x+2)}} = \\htmlClass{term-pa}{\\frac{-1}{x+1}} + \\htmlClass{term-pb}{\\frac{2}{x+2}}' },
];

const PF_TERMS: FormulaTerm[] = [
  { key: 'whole', role: 'f', tex: '\\frac{P(x)}{(x-p)(x-q)}', text: 'The rational function you were given.' },
  { key: 'pa', role: 'area2', tex: '\\frac{A}{x-p}', text: 'First simple piece. It integrates to A·ln|x − p|.' },
  { key: 'pb', role: 'g', tex: '\\frac{B}{x-q}', text: 'Second simple piece. It integrates to B·ln|x − q|.' },
];

const capped = (fn: Fn): Fn => (x) => {
  const y = fn(x);
  return Math.abs(y) > 40 ? NaN : y;
};

function PFPanel() {
  const { active } = useHighlight();
  const [pick, setPick] = useState(PFS[1].id);
  const c = PFS.find((q) => q.id === pick)!;
  const [x, setX] = useState(3);
  const [showPieces, setShowPieces] = useState(true);
  const height = useFitHeight({ ideal: 380, min: 260, reserve: 420 });
  const pa = useMemo<Fn>(() => (s) => c.A / (s - c.p), [c]);
  const pb = useMemo<Fn>(() => (s) => c.B / (s - c.q), [c]);
  const f = useMemo<Fn>(() => (s) => pa(s) + pb(s), [pa, pb]);
  const xx = Math.min(Math.max(x, c.lo - 1.5), c.hi + 1);
  const exact = c.A * (Math.log(Math.abs(c.hi - c.p)) - Math.log(Math.abs(c.lo - c.p))) + c.B * (Math.log(Math.abs(c.hi - c.q)) - Math.log(Math.abs(c.lo - c.q)));
  const numeric = integrate(f, c.lo, c.hi);
  const region = useMemo(() => signedRegions(f, c.lo, c.hi), [f, c]);
  const a1 = pa(xx);
  const b1 = pb(xx);

  return (
    <>
      <ControlRow>
        <Segmented label="Function" value={pick} options={PFS.map((q) => ({ value: q.id, label: q.label }))} onChange={(v) => { setPick(v); setX(PFS.find((q) => q.id === v)!.lo + 1); }} />
      </ControlRow>
      <div className={styles.panelLabel}>
        <span style={{ color: roles.f.text }}>f(x)</span> is exactly <span style={{ color: roles.area2.text }}>A/(x − p)</span> stacked on{' '}
        <span style={{ color: roles.g.text }}>B/(x − q)</span>. Shaded: ∫ from {c.lo} to {c.hi}.
      </div>
      <Graph x={[-3.5, 5]} y={[-6, 6]} height={height} label={`Partial fractions for ${c.label}.`}>
        {[...region.adds, ...region.subtracts].map((pts, i) => (
          <Polygon key={i} points={pts} color={roles.area.stroke} fillOpacity={0.3} weight={0} />
        ))}
        {showPieces ? (
          <>
            <Plot.OfX y={capped(pa)} color={roles.area2.stroke} weight={active === 'pa' ? 4 : 2} style="dashed" />
            <Plot.OfX y={capped(pb)} color={roles.g.stroke} weight={active === 'pb' ? 4 : 2} style="dashed" />
          </>
        ) : null}
        <Plot.OfX y={capped(f)} color={roles.f.stroke} weight={active === 'whole' ? 5 : 3} />
        {[c.p, c.q].map((pole) => (
          <Line.Segment key={pole} point1={[pole, -6]} point2={[pole, 6]} color={ink.muted} weight={1} style="dashed" />
        ))}
        {Number.isFinite(a1) && Number.isFinite(b1) && Math.abs(a1) < 40 && Math.abs(b1) < 40 ? (
          <>
            <Line.Segment point1={[xx, 0]} point2={[xx, a1]} color={roles.area2.stroke} weight={6} />
            <Line.Segment point1={[xx + 0.04, a1]} point2={[xx + 0.04, a1 + b1]} color={roles.g.stroke} weight={6} />
            <Point x={xx} y={a1 + b1} color={roles.f.stroke} />
          </>
        ) : null}
      </Graph>
      <ControlRow>
        <Slider label="Check at x" value={xx} min={c.lo - 1.5} max={c.hi + 1} step={0.01} onChange={setX} format={(q) => fmt(q, 2)} />
        <label className={styles.check}>
          <input type="checkbox" checked={showPieces} onChange={(e) => setShowPieces(e.target.checked)} />
          Show the pieces
        </label>
      </ControlRow>
      <Readouts>
        <Readout label="A/(x − p) + B/(x − q)" value={`${fmt(a1, 3)} + ${fmt(b1, 3)}`} highlightKey="pa" />
        <Readout label="f(x)" value={fmt(f(xx), 3)} role="f" highlightKey="whole" note="the same number" />
        <Readout label={`∫ from ${c.lo} to ${c.hi}, by logs`} value={fmt(exact)} role="area" note="A ln|x − p| + B ln|x − q|" />
        <Readout label="Numerical check" value={fmt(numeric)} role="area" />
      </Readouts>
    </>
  );
}

/* ---------------- module ---------------- */

export function Techniques() {
  const [tab, setTab] = useState<Tab>('parts');

  const model = (
    <>
      <Tabs
        label="Technique"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'parts', label: 'Integration by parts' },
          { value: 'pf', label: 'Partial fractions' },
        ]}
      />
      {tab === 'parts' ? <PartsPanel /> : <PFPanel />}
    </>
  );

  const math =
    tab === 'parts' ? (
      <FormulaLink tex={PARTS_TEX} terms={PARTS_TERMS} caption="It comes from the product rule: d(uv) = u dv + v du. Integrate both sides and rearrange." />
    ) : (
      <FormulaLink tex={PFS[1].tex} terms={PF_TERMS} caption="Cover-up trick: to find A, cover (x − 1) and plug x = 1 into what’s left: (5 − 1)/(1 + 1) = 2." />
    );

  return (
    <ModuleLayout
      id="I5"
      model={model}
      keyIdeas={[
        <><strong>Integration by parts undoes the product rule:</strong> ∫u dv = uv − ∫v du. In the picture, the two areas always fill the uv rectangle, so if ∫v du is easier than ∫u dv, you trade for it.</>,
        <><strong>Choose u to be the part that gets simpler when you differentiate it.</strong> LIATE (logs, inverse trig, algebraic, trig, exponential) is a good guide: pick u from earlier in the list. dv must be something you can integrate.</>,
        <><strong>Repeat parts until the polynomial runs out</strong> for integrals like ∫x²eˣ dx or ∫x² sin x dx. A table of derivatives and antiderivatives keeps the signs straight.</>,
        <><strong>Partial fractions split a rational function into simple pieces</strong>, each of which integrates to a log: ∫ A/(x − p) dx = A ln|x − p| + C. On the BC exam the denominator factors into different linear factors.</>,
        <><strong>Find A and B by covering up.</strong> To find A in A/(x − p), cover the factor (x − p) in the original fraction and plug in x = p.</>,
        <><strong>Check the degrees first.</strong> If the top’s degree is at least the bottom’s, divide first. If the bottom doesn’t factor, try completing the square for an arctan. And always try u-substitution before either technique: it’s faster when it works.</>,
      ]}
      notice={[
        <>By parts: drag <strong>Trace the curve</strong>. The two areas grow together and always fill the dashed rectangle u·v.</>,
        <>By parts: switch between the three integrals. In each one the area you want is hard on its own, but the other one is easy.</>,
        <>Partial fractions: move <strong>Check at x</strong>. The two colored bars stack up to land exactly on the blue curve, at every x.</>,
        <>Partial fractions: compare the log answer with the numerical check. They agree to every digit shown.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>For ∫ x eˣ dx, which choice makes integration by parts work?</>}
          options={[
            { id: 'a', label: 'u = x and dv = eˣ dx' },
            { id: 'b', label: 'u = eˣ and dv = x dx' },
            { id: 'c', label: 'Either one; they’re equally easy' },
          ]}
          correct="a"
          explanation={<>With u = x, du = dx and v = eˣ, so you trade for ∫eˣ dx, which is easy: x eˣ − eˣ + C. With u = eˣ and v = x²/2, you trade for ∫(x²/2)eˣ dx, which is worse than where you started.</>}
          checkHint="Choose ∫₀¹ x eˣ dx: the area you trade for is ∫eˣ dx, the region next to the u-axis."
          onSetup={() => setTab('parts')}
          onReveal={() => {}}
        />
      }
      math={math}
      misconception={{
        claim: '“∫ 1/(x² − 1) dx = ln|x² − 1| + C.”',
        disproof: <>Differentiate the claim: d/dx ln|x² − 1| = 2x/(x² − 1), not 1/(x² − 1). There’s no 2x on top, so this isn’t a u-substitution. Split it into partial fractions instead: ½ ln|x − 1| − ½ ln|x + 1| + C.</>,
      }}
      onTheExam={[
        <>Multiple choice often gives an antiderivative from parts or partial fractions. You can check a choice by differentiating it.</>,
        <>Partial fractions on the BC exam use different linear factors only, like (x − 1)(x + 2). No repeated or quadratic factors.</>,
        <>An integral like ∫ 1/(x² + 4x + 5) dx doesn’t factor: complete the square to (x + 2)² + 1 and get arctan(x + 2) + C.</>,
        <>Parts often appears inside an improper integral, like ∫₀^∞ x e⁻ˣ dx = 1.</>,
      ]}
    />
  );
}
