import { Line, Plot, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, Readout, Readouts, Slider } from '../../components/controls';
import { CurvePicker } from '../../components/CurvePicker';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { useFitHeight } from '../../components/useFitHeight';
import { arcLength, curveBounds, fmt, speed as speedAt, type Vec2 } from '../../math';
import { ink, roles } from '../../theme';
import { CIRCLE, CIRCLE_TWICE, CYCLOID, LOOP, PARABOLA, type CurveChoice } from '../curves';
import styles from '../../components/shared.module.css';

const ARCH: CurveChoice = { ...CYCLOID, id: 'arch', label: 'One cycloid arch: ⟨t − sin t, 1 − cos t⟩, 0 ≤ t ≤ 2π', t1: 2 * Math.PI };
const PRESETS: CurveChoice[] = [CIRCLE, ARCH, PARABOLA, LOOP, CIRCLE_TWICE];

const TEX =
  '\\htmlClass{term-L}{L} = \\htmlClass{term-sum}{\\int_a^b} \\htmlClass{term-hyp}{\\sqrt{\\htmlClass{term-dx}{\\left(\\tfrac{dx}{dt}\\right)^2} + \\htmlClass{term-dy}{\\left(\\tfrac{dy}{dt}\\right)^2}}}\\,dt';

const TERMS: FormulaTerm[] = [
  { key: 'dx', role: 'f', tex: '(dx/dt)^2', text: 'Horizontal leg of a tiny segment, per unit of time.' },
  { key: 'dy', role: 'g', tex: '(dy/dt)^2', text: 'Vertical leg, per unit of time.' },
  { key: 'hyp', role: 'velocity', tex: '\\sqrt{\\cdots}', text: 'Pythagoras: the segment’s length per unit of time. That’s the speed.' },
  { key: 'sum', role: 'area', tex: '\\int_a^b', text: 'Add up every tiny segment from t = a to t = b: the area under the speed graph.' },
];

export function ArcLength() {
  const { active } = useHighlight();
  const [choice, setChoice] = useState<CurveChoice>(PRESETS[0]);
  const [n, setN] = useState(6);
  const [k, setK] = useState(1);
  const [hiding, setHiding] = useState(false);
  const height = useFitHeight({ ideal: 320, min: 230, reserve: 520 });

  const { r, t0, t1 } = choice;
  const view = useMemo(() => curveBounds(r, t0, t1, 0.15), [r, t0, t1]);
  const pts = useMemo(() => Array.from({ length: n + 1 }, (_, i) => r(t0 + ((t1 - t0) * i) / n)), [r, t0, t1, n]);
  const segs = pts.slice(0, -1).map((p, i) => Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]));
  const polyLen = segs.reduce((a, b) => a + b, 0);
  const exact = useMemo(() => arcLength(r, t0, t1), [r, t0, t1]);
  const kk = Math.min(k, n) - 1;
  const p0 = pts[kk];
  const p1 = pts[kk + 1];
  const corner: Vec2 = [p1[0], p0[1]];
  const dt = (t1 - t0) / n;
  const sp = useMemo(() => (s: number) => speedAt(r, s), [r]);
  const spMax = useMemo(() => {
    let m = 0;
    for (let i = 0; i <= 300; i++) m = Math.max(m, sp(t0 + ((t1 - t0) * i) / 300));
    return Math.max(m, ...segs.map((s) => s / dt));
  }, [sp, t0, t1, segs, dt]);
  const lit = (key: string) => active === key;

  const load = (c: CurveChoice) => {
    setChoice(c);
    setK(1);
  };

  const model = (
    <>
      <div className={styles.panelLabel}>
        The curve, approximated by {n} straight segments. Segment {kk + 1} shows its <span style={{ color: roles.f.text }}>Δx</span> and{' '}
        <span style={{ color: roles.g.text }}>Δy</span>.
      </div>
      <Graph x={view.x} y={view.y} height={height} equalScale label={`Curve ${choice.label} with ${n} segments.`}>
        <Plot.Parametric t={[t0, t1]} xy={r} color={roles.velocity.stroke} weight={2} opacity={0.5} />
        <Polyline points={pts} color={ink.ink} weight={2} />
        {n <= 60 ? pts.map((p, i) => <Point key={i} x={p[0]} y={p[1]} color={ink.ink} opacity={0.8} />) : null}
        <Line.Segment point1={p0} point2={corner} color={roles.f.stroke} weight={lit('dx') ? 6 : 4} />
        <Line.Segment point1={corner} point2={p1} color={roles.g.stroke} weight={lit('dy') ? 6 : 4} />
        <Line.Segment point1={p0} point2={p1} color={roles.velocity.stroke} weight={lit('hyp') ? 7 : 5} />
      </Graph>

      <div className={styles.panelLabel}>
        <span style={{ color: roles.velocity.text }}>Speed √(x′² + y′²)</span> against t. Each bar is a segment’s length ÷ Δt, so the bars’{' '}
        <span style={{ color: roles.area.text }}>total area</span> is the polygon’s length.
      </div>
      <Graph x={[t0, t1]} y={[-spMax * 0.22, spMax * 1.15]} height={150} xName="t" yName="speed" label="Graph of speed against t with bars for each segment.">
        {segs.map((s, i) => {
          const a = t0 + dt * i;
          const h = s / dt;
          return <Polygon key={i} points={[[a, 0], [a + dt, 0], [a + dt, h], [a, h]]} color={roles.area.stroke} fillOpacity={i === kk ? 0.7 : lit('sum') ? 0.5 : 0.3} weight={n > 60 ? 0.4 : 1} />;
        })}
        <Plot.OfX y={sp} domain={[t0, t1]} color={roles.velocity.stroke} weight={2.5} />
      </Graph>

      <Readouts>
        <Readout label={`Segment ${kk + 1}: √(Δx² + Δy²)`} value={fmt(segs[kk])} role="velocity" highlightKey="hyp" note={`Δx = ${fmt(p1[0] - p0[0], 3)}, Δy = ${fmt(p1[1] - p0[1], 3)}`} />
        <Readout label={`Polygon, ${n} segments`} value={fmt(polyLen)} note="always a bit short" />
        <Readout label="Arc length ∫ speed dt" value={hiding ? '?' : fmt(exact)} role="area" highlightKey="sum" note={hiding ? 'Hidden until you check your prediction' : undefined} />
        <Readout label="Gap" value={hiding ? '?' : fmt(exact - polyLen)} note="shrinks as n grows" />
      </Readouts>

      <ControlRow>
        <Slider label="Segments n" value={n} min={1} max={100} step={1} onChange={(v) => { setN(v); setK((old) => Math.min(old, v)); }} format={(v) => `${v}`} />
        <Slider label="Show segment" value={Math.min(k, n)} min={1} max={n} step={1} onChange={setK} format={(v) => `${v}`} />
      </ControlRow>
      <CurvePicker
        presets={PRESETS}
        current={choice}
        onPick={load}
        onReset={() => {
          load(choice);
          setN(6);
          setHiding(false);
        }}
        onCustom={(c) => load({ id: `custom:${c.label}`, label: c.label, r: c.r, t0: c.t0, t1: c.t1 })}
      />
    </>
  );

  return (
    <ModuleLayout
      id="P3"
      model={model}
      keyIdeas={[
        <><strong>Approximate the curve with straight segments.</strong> By the Pythagorean theorem, each one has length √(Δx² + Δy²). Add them up and you have the length of a polygon that hugs the curve.</>,
        <><strong>Shrink the segments and you get an integral.</strong> Over a short time Δt, Δx ≈ x′(t)·Δt and Δy ≈ y′(t)·Δt, so a segment’s length is about √(x′² + y′²)·Δt. Adding them up and letting Δt → 0 gives L = ∫ₐᵇ √((dx/dt)² + (dy/dt)²) dt.</>,
        <><strong>The integrand is the speed.</strong> Arc length is the integral of speed: the distance the particle travels. If it goes over part of the curve twice, that part counts twice.</>,
        <><strong>For y = f(x), use x as the parameter.</strong> With x = t, dx/dt = 1, and the formula becomes L = ∫ₐᵇ √(1 + (f′(x))²) dx.</>,
        <><strong>Most arc-length integrals can’t be done by hand.</strong> Set them up carefully and let the calculator evaluate them.</>,
      ]}
      notice={[
        <>Raise <strong>Segments n</strong> on the circle. The polygon’s length climbs toward 2π ≈ 6.2832 and never passes it.</>,
        <>Watch the lower graph as n grows. The bars become a Riemann sum for the speed, closing in on the area under it.</>,
        <>Choose the cycloid arch. The speed drops to 0 at both ends (the particle stops), yet the length comes out to exactly 8.</>,
        <>Choose “Circle twice.” The picture is the same circle, but the length doubles.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>x = cos 2t, y = sin 2t for 0 ≤ t ≤ 2π. What does ∫₀^2π √((dx/dt)² + (dy/dt)²) dt equal?</>}
          options={[
            { id: 'pi', label: 'π' },
            { id: '2pi', label: '2π, the circumference' },
            { id: '4pi', label: '4π' },
          ]}
          correct="4pi"
          explanation={<>The speed is √(4 sin²2t + 4 cos²2t) = 2, and the interval is 2π long, so the integral is 4π. The particle goes around the unit circle twice. The integral measures distance traveled, not the length of the picture.</>}
          checkHint="Look at the speed graph: it’s flat at 2 for the whole interval, so the area is 2 × 2π."
          onSetup={() => {
            load(CIRCLE_TWICE);
            setN(12);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="For y = f(x): L = ∫ₐᵇ √(1 + (dy/dx)²) dx. It’s the same formula with x as the parameter." />}
      misconception={{
        claim: '“The arc length integral always gives the length of the curve you see.”',
        disproof: <>Choose “Circle twice.” The picture is a unit circle, with circumference 2π, but the integral gives 4π because the particle traces it twice. Make sure the t-interval covers the curve exactly once.</>,
      }}
      onTheExam={[
        <>BC free response: “Find the total distance traveled from t = 0 to t = 3” is this integral. Write it out, then use the calculator.</>,
        <>Multiple choice often asks you to set up the length of y = f(x) on [a, b]: ∫ₐᵇ √(1 + (f′(x))²) dx.</>,
        <>Check that the limits are values of t (or of x, for y = f(x)), and that the interval traces the part of the curve you want.</>,
        <>Don’t confuse this with displacement, which is a vector (see “From velocity back to position”).</>,
      ]}
    />
  );
}
