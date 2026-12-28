import { Line, Plot, Point, Text, Vector } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, PlayPause, Readout, Readouts, Slider } from '../../components/controls';
import { CurvePicker } from '../../components/CurvePicker';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { useFitHeight } from '../../components/useFitHeight';
import { useTimeline } from '../../components/useTimeline';
import { curveBounds, fmt, velocity, type Curve } from '../../math';
import { ink, roles } from '../../theme';
import { CIRCLE, CYCLOID, ELLIPSE, LOOP, type CurveChoice } from '../curves';
import styles from '../../components/shared.module.css';

const PRESETS: CurveChoice[] = [CIRCLE, LOOP, CYCLOID, ELLIPSE];

const TEX = '\\htmlClass{term-pt}{\\big(\\,\\htmlClass{term-x}{x(t)},\\ \\htmlClass{term-y}{y(t)}\\,\\big)}';
const TERMS: FormulaTerm[] = [
  { key: 'x', role: 'f', tex: 'x(t)', text: 'How far right the particle is at time t: the left-hand small graph.' },
  { key: 'y', role: 'g', tex: 'y(t)', text: 'How high it is at time t: the right-hand small graph.' },
  { key: 'pt', role: 'position', tex: '(x(t), y(t))', text: 'Put the two together and you get one point: where the particle is at time t.' },
];

/** Times in [t0, t1] where the curve passes through (px, py), to the nearest sample. */
function visits(r: Curve, t0: number, t1: number, px: number, py: number, tol: number): number[] {
  const out: number[] = [];
  const n = 2000;
  let last = -Infinity;
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const [x, y] = r(t);
    if (Math.hypot(x - px, y - py) < tol && t - last > (t1 - t0) / 40) {
      out.push(t);
      last = t;
    }
  }
  return out;
}

export function ParametricCurves() {
  const { active } = useHighlight();
  const [choice, setChoice] = useState<CurveChoice>(PRESETS[0]);
  const [showAlt, setShowAlt] = useState(false);
  const [hiding, setHiding] = useState(false);
  const { t, setT, scrub, playing, setPlaying, toggle, speed, setSpeed } = useTimeline(choice.t0, choice.t1, choice.t0 + (choice.t1 - choice.t0) * 0.3);
  const height = useFitHeight({ ideal: 330, min: 230, reserve: 520 });

  const { r, t0, t1 } = choice;
  const view = useMemo(() => curveBounds(r, t0, t1), [r, t0, t1]);
  const [x, y] = r(t);
  const [vx, vy] = velocity(r, t);
  const span = Math.max(view.x[1] - view.x[0], view.y[1] - view.y[0]);
  const arrows = useMemo(() => {
    const out: { tail: [number, number]; tip: [number, number] }[] = [];
    const k = 9;
    for (let i = 0; i < k; i++) {
      const s = t0 + ((t1 - t0) * (i + 0.5)) / k;
      const p = r(s);
      const v = velocity(r, s);
      const m = Math.hypot(v[0], v[1]);
      if (m < 1e-6) continue;
      const len = span * 0.045;
      out.push({ tail: p, tip: [p[0] + (v[0] / m) * len, p[1] + (v[1] / m) * len] });
    }
    return out;
  }, [r, t0, t1, span]);
  const altPoint = choice.alt && showAlt ? choice.alt.r(t) : null;
  const again = useMemo(() => visits(r, t0, t1, x, y, span * 0.004), [r, t0, t1, x, y, span]);
  const xRange = useMemo(() => [view.x[0], view.x[1]] as [number, number], [view]);
  const yRange = useMemo(() => [view.y[0], view.y[1]] as [number, number], [view]);
  const lit = (k: string) => active === k;
  const small = 150;

  const load = (c: CurveChoice, start?: number) => {
    setChoice(c);
    setPlaying(false);
    setT(start ?? c.t0 + (c.t1 - c.t0) * 0.3);
  };

  const model = (
    <>
      <div className={styles.panelLabel}>The path in the xy-plane. Arrows show the direction of motion as t increases.</div>
      <Graph x={view.x} y={view.y} height={height} equalScale label={`Parametric curve ${choice.label} at t = ${fmt(t, 2)}.`}>
        <Plot.Parametric t={[t0, t1]} xy={r} color={ink.trace} weight={2} />
        <Plot.Parametric t={[t0, Math.max(t, t0 + 1e-6)]} xy={r} color={roles.f.stroke} weight={3.5} />
        {arrows.map((a, i) => (
          <Vector key={i} tail={a.tail} tip={a.tip} color={ink.muted} weight={2} />
        ))}
        {altPoint ? <Point x={altPoint[0]} y={altPoint[1]} color={roles.velocity.stroke} /> : null}
        {lit('x') ? <Line.Segment point1={[view.x[0], y]} point2={[x, y]} color={roles.f.stroke} weight={4} /> : null}
        {lit('y') ? <Line.Segment point1={[x, view.y[0]]} point2={[x, y]} color={roles.g.stroke} weight={4} /> : null}
        <Point x={x} y={y} color={ink.ink} />
        <Text x={x} y={y} attach="se" attachDistance={12} size={15} color={ink.ink}>
          {`t = ${fmt(t, 2)}`}
        </Text>
      </Graph>

      <div className={styles.twoUp}>
        <div>
          <div className={styles.panelLabel}>
            <span style={{ color: roles.f.text }}>x(t)</span> against t
          </div>
          <Graph x={[t0, t1]} y={xRange} height={small} xName="t" yName="x" label="Graph of x against t.">
            <Plot.OfX y={(s) => r(s)[0]} domain={[t0, t1]} color={roles.f.stroke} weight={lit('x') ? 4 : 2.5} />
            <Line.Segment point1={[t, xRange[0]]} point2={[t, xRange[1]]} color={ink.muted} weight={1} style="dashed" />
            <Point x={t} y={x} color={roles.f.stroke} />
          </Graph>
        </div>
        <div>
          <div className={styles.panelLabel}>
            <span style={{ color: roles.g.text }}>y(t)</span> against t
          </div>
          <Graph x={[t0, t1]} y={yRange} height={small} xName="t" yName="y" label="Graph of y against t.">
            <Plot.OfX y={(s) => r(s)[1]} domain={[t0, t1]} color={roles.g.stroke} weight={lit('y') ? 4 : 2.5} />
            <Line.Segment point1={[t, yRange[0]]} point2={[t, yRange[1]]} color={ink.muted} weight={1} style="dashed" />
            <Point x={t} y={y} color={roles.g.stroke} />
          </Graph>
        </div>
      </div>

      <Readouts>
        <Readout label="Position (x(t), y(t))" value={`(${fmt(x, 3)}, ${fmt(y, 3)})`} role="position" highlightKey="pt" />
        <Readout label="Moving" value={`${Math.abs(vx) < 1e-6 ? 'not sideways' : vx > 0 ? 'right' : 'left'}, ${Math.abs(vy) < 1e-6 ? 'not up or down' : vy > 0 ? 'up' : 'down'}`} note="signs of x′(t) and y′(t)" />
        <Readout
          label="Times at this point"
          value={hiding ? '?' : again.map((s) => fmt(s, 2)).join(' and ') || fmt(t, 2)}
          note={hiding ? 'Hidden until you check your prediction' : again.length > 1 ? 'the path crosses itself here' : 'visited once'}
        />
      </Readouts>

      <ControlRow>
        <PlayPause playing={playing} onToggle={toggle} speed={speed} onSpeed={setSpeed} />
        <Slider label="Time t" value={t} min={t0} max={t1} step={(t1 - t0) / 500} onChange={scrub} format={(v) => fmt(v, 2)} />
      </ControlRow>
      {choice.alt ? (
        <label className={styles.check}>
          <input type="checkbox" checked={showAlt} onChange={(e) => setShowAlt(e.target.checked)} />
          <span>
            Second particle on the same path: <span style={{ color: roles.velocity.text }}>{choice.alt.label}</span>
          </span>
        </label>
      ) : null}
      <CurvePicker
        presets={PRESETS}
        current={choice}
        onPick={(c) => load(c)}
        onReset={() => {
          load(choice);
          setShowAlt(false);
          setHiding(false);
        }}
        onCustom={(c) => load({ id: `custom:${c.label}`, label: c.label, r: c.r, t0: c.t0, t1: c.t1 })}
      />
    </>
  );

  return (
    <ModuleLayout
      id="P1"
      model={model}
      keyIdeas={[
        <><strong>Two functions, one path.</strong> x(t) and y(t) tell you where a particle is at time t. The curve is every point it visits.</>,
        <><strong>The curve hides time.</strong> From the picture alone you can’t tell how fast the particle moved, when it was where, or how many times it went around. The same curve can be traced fast, slow, backward or twice.</>,
        <><strong>Direction comes from t increasing.</strong> The particle moves right when x′(t) &gt; 0 and left when x′(t) &lt; 0; up when y′(t) &gt; 0 and down when y′(t) &lt; 0.</>,
        <><strong>Read x(t) and y(t) as separate graphs.</strong> Each one is an ordinary function of t, and questions often give you just one of them as a table or graph.</>,
        <><strong>Eliminating t gives the shape but loses the motion.</strong> x = cos t, y = sin t becomes x² + y² = 1, but that equation doesn’t say where the particle starts, which way it goes or how fast.</>,
        <><strong>A path can cross itself.</strong> The particle can be at the same point at two different times.</>,
      ]}
      notice={[
        <>On the circle, turn on the <strong>second particle</strong>. It traces the same circle twice as fast and goes around twice. Same curve, different motion.</>,
        <>Choose the loop and press <strong>Play</strong>. Watch the small x(t) graph: while it falls, the particle moves left.</>,
        <>On the loop, put t near −1.73 and then near 1.73. The particle is at the same point (3, 0) at two different times.</>,
        <>Play the cycloid and watch the bottom points. The particle comes to a complete stop there before rising again.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>The loop: x(t) = t², y(t) = t³ − 3t for −2.1 ≤ t ≤ 2.1. How many times does the particle pass through the point (3, 0)?</>}
          options={[
            { id: 'never', label: 'Never' },
            { id: 'once', label: 'Once' },
            { id: 'twice', label: 'Twice' },
          ]}
          correct="twice"
          explanation={<>x = 3 means t² = 3, so t = −√3 or t = √3. At both times y = t(t² − 3) = 0. The particle passes (3, 0) going one way at t ≈ −1.73 and comes back through it at t ≈ 1.73.</>}
          checkHint="Drag t to −1.73 and to 1.73, and read “Times at this point.”"
          onSetup={() => {
            load(LOOP, LOOP.t0);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="A parametric curve is one point per time. The xy-picture shows the points; the two small graphs show the times." />}
      misconception={{
        claim: '“The parametric curve shows how fast the particle moves.”',
        disproof: <>Turn on the second particle on the circle. Both particles trace exactly the same circle, but one goes twice as fast. The speed is in x(t) and y(t), not in the shape.</>,
      }}
      onTheExam={[
        <>BC free response often gives x′(t) and y′(t) and a starting point. Position later is the start plus an integral of each component (see the vectors track).</>,
        <>“Moving to the left” means x′(t) &lt; 0. “At rest” means x′(t) = 0 and y′(t) = 0 at the same time.</>,
        <>Answer with points when asked for points: give (x, y), not the value of t.</>,
        <>Your calculator can graph in parametric mode. Set the t-range to match the question.</>,
      ]}
    />
  );
}
