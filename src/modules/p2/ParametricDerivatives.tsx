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
import { acceleration, curveBounds, fmt, secondDerivativeYX, signChanges, slopeDyDx, velocity, type Curve } from '../../math';
import { ink, roles } from '../../theme';
import { CIRCLE, CYCLOID, ELLIPSE, LOOP, type CurveChoice } from '../curves';
import styles from '../../components/shared.module.css';

const PRESETS: CurveChoice[] = [LOOP, CIRCLE, CYCLOID, ELLIPSE];

const TEX =
  '\\htmlClass{term-slope}{\\frac{dy}{dx}} = \\frac{\\htmlClass{term-dy}{dy/dt}}{\\htmlClass{term-dx}{dx/dt}}' +
  '\\qquad \\htmlClass{term-conc}{\\frac{d^2y}{dx^2} = \\frac{\\frac{d}{dt}\\left(\\frac{dy}{dx}\\right)}{dx/dt}}';

const TERMS: FormulaTerm[] = [
  { key: 'dx', role: 'f', tex: 'dx/dt', text: 'How fast the particle moves sideways: the horizontal leg of the velocity.' },
  { key: 'dy', role: 'g', tex: 'dy/dt', text: 'How fast it moves up or down: the vertical leg.' },
  { key: 'slope', role: 'rate', tex: 'dy/dx', text: 'Rise over run of the velocity arrow: the slope of the tangent line. The dt’s cancel.' },
  { key: 'conc', role: 'rate', tex: '\\frac{d^2y}{dx^2}', text: 'Concavity: how the slope changes per unit of x, so divide by dx/dt once more.' },
];

interface Special {
  t: number;
  kind: 'horizontal' | 'vertical' | 'stopped';
}

/** Horizontal tangents, vertical tangents and stops on [t0, t1]. */
function specialPoints(r: Curve, t0: number, t1: number): Special[] {
  const dx = (t: number) => velocity(r, t)[0];
  const dy = (t: number) => velocity(r, t)[1];
  const cands = [...signChanges(dx, t0, t1), ...signChanges(dy, t0, t1)];
  // Stops where the speed dips to zero without x′ changing sign (like a cycloid's cusps).
  const n = 800;
  for (let i = 1; i < n; i++) {
    const s = t0 + ((t1 - t0) * i) / n;
    const sp = Math.hypot(...velocity(r, s));
    const before = Math.hypot(...velocity(r, s - (t1 - t0) / n));
    const after = Math.hypot(...velocity(r, s + (t1 - t0) / n));
    if (sp < 0.02 && sp <= before && sp <= after) cands.push(s);
  }
  const out: Special[] = [];
  for (const t of cands.sort((a, b) => a - b)) {
    if (out.some((o) => Math.abs(o.t - t) < (t1 - t0) / 200)) continue;
    const [vx, vy] = velocity(r, t);
    const scale = Math.max(1, Math.hypot(vx, vy));
    const zx = Math.abs(vx) < 1e-3 * scale;
    const zy = Math.abs(vy) < 1e-3 * scale;
    if (zx && zy) out.push({ t, kind: 'stopped' });
    else if (zy) out.push({ t, kind: 'horizontal' });
    else if (zx) out.push({ t, kind: 'vertical' });
  }
  return out;
}

export function ParametricDerivatives() {
  const { active } = useHighlight();
  const [choice, setChoice] = useState<CurveChoice>(PRESETS[0]);
  const [scale, setScale] = useState(0.8);
  const [hiding, setHiding] = useState(false);
  const { t, setT, scrub, playing, setPlaying, toggle, speed, setSpeed } = useTimeline(choice.t0, choice.t1, -0.6, 10);
  const height = useFitHeight({ ideal: 400, min: 260, reserve: 400 });

  const { r, t0, t1 } = choice;
  const view = useMemo(() => curveBounds(r, t0, t1, 0.25), [r, t0, t1]);
  const specials = useMemo(() => specialPoints(r, t0, t1), [r, t0, t1]);
  const [x, y] = r(t);
  const [vx, vy] = velocity(r, t);
  const [ax, ay] = acceleration(r, t);
  const slope = slopeDyDx(r, t);
  const d2 = secondDerivativeYX(r, t);
  const wrong = ax !== 0 ? ay / ax : NaN;
  const span = Math.max(view.x[1] - view.x[0], view.y[1] - view.y[0]);
  const k = scale;
  const tipX: [number, number] = [x + vx * k, y];
  const tip: [number, number] = [x + vx * k, y + vy * k];
  const lit = (key: string) => active === key;

  const tangent = (() => {
    const L = span * 0.35;
    if (slope.kind === 'finite') {
      const m = slope.value;
      const d = L / Math.sqrt(1 + m * m);
      return [[x - d, y - m * d], [x + d, y + m * d]] as [number, number][];
    }
    if (slope.kind === 'vertical') return [[x, y - L], [x, y + L]] as [number, number][];
    return null;
  })();

  const slopeText = slope.kind === 'finite' ? fmt(slope.value) : slope.kind === 'vertical' ? 'vertical tangent' : 'undefined (stopped)';
  const concText = Number.isFinite(d2) ? (d2 > 0 ? 'concave up' : d2 < 0 ? 'concave down' : 'no concavity') : 'undefined here';

  const load = (c: CurveChoice, start?: number) => {
    setChoice(c);
    setPlaying(false);
    setT(start ?? c.t0 + (c.t1 - c.t0) * 0.35);
  };

  const model = (
    <>
      <div className={styles.panelLabel}>
        The <span style={{ color: roles.velocity.text }}>velocity arrow</span> splits into{' '}
        <span style={{ color: roles.f.text }}>dx/dt</span> across and <span style={{ color: roles.g.text }}>dy/dt</span> up.
        The <span style={{ color: roles.rate.text }}>tangent line</span> has slope dy/dx.
      </div>
      <Graph x={view.x} y={view.y} height={height} equalScale label={`Curve ${choice.label} at t = ${fmt(t, 2)} with slope ${slopeText}.`}>
        <Plot.Parametric t={[t0, t1]} xy={r} color={ink.muted} weight={2.5} />
        {tangent ? <Line.Segment point1={tangent[0]} point2={tangent[1]} color={roles.rate.stroke} weight={lit('slope') ? 5 : 3} /> : null}
        {specials.map((s, i) => {
          const p = r(s.t);
          const color = s.kind === 'horizontal' ? roles.rate.stroke : s.kind === 'vertical' ? roles.negArea.stroke : ink.ink;
          return <Point key={i} x={p[0]} y={p[1]} color={color} opacity={0.85} />;
        })}
        {Math.abs(vx * k) > 1e-6 ? <Vector tail={[x, y]} tip={tipX} color={roles.f.stroke} weight={lit("dx") ? 5 : 3} /> : null}
        {Math.abs(vy * k) > 1e-6 ? <Vector tail={tipX} tip={tip} color={roles.g.stroke} weight={lit("dy") ? 5 : 3} /> : null}
        {Math.hypot(vx, vy) > 1e-6 ? <Vector tail={[x, y]} tip={tip} color={roles.velocity.stroke} weight={3} /> : null}
        <Point x={x} y={y} color={ink.ink} />
        <Text x={tipX[0]} y={tipX[1]} attach={vy >= 0 ? 'n' : 's'} attachDistance={10} size={15} color={roles.f.text}>
          dx/dt
        </Text>
        <Text x={tip[0]} y={(tip[1] + y) / 2} attach={vx >= 0 ? 'e' : 'w'} attachDistance={8} size={15} color={roles.g.text}>
          dy/dt
        </Text>
      </Graph>
      <p className={styles.legendLine}>
        Dots mark <span style={{ color: roles.rate.text }}>horizontal tangents</span> (dy/dt = 0),{' '}
        <span style={{ color: roles.negArea.text }}>vertical tangents</span> (dx/dt = 0) and <strong>stops</strong> (both 0).
      </p>

      <Readouts>
        <Readout label="dx/dt" value={fmt(vx)} role="f" highlightKey="dx" />
        <Readout label="dy/dt" value={fmt(vy)} role="g" highlightKey="dy" />
        <Readout label="dy/dx = (dy/dt) ÷ (dx/dt)" value={hiding ? '?' : slopeText} role="rate" highlightKey="slope" note={hiding ? 'Hidden until you check your prediction' : undefined} />
        <Readout label="d²y/dx²" value={hiding ? '?' : fmt(d2)} role="rate" highlightKey="conc" note={hiding ? undefined : concText} />
        <Readout label="(d²y/dt²) ÷ (d²x/dt²)" value={fmt(wrong)} note="the common wrong formula, for comparison" />
      </Readouts>

      <ControlRow>
        <PlayPause playing={playing} onToggle={toggle} speed={speed} onSpeed={setSpeed} />
        <Slider label="Time t" value={t} min={t0} max={t1} step={(t1 - t0) / 500} onChange={scrub} format={(v) => fmt(v, 2)} />
      </ControlRow>
      <ControlRow>
        <Slider label="Arrow scale" value={scale} min={0.1} max={1.5} step={0.05} onChange={setScale} format={(v) => `${fmt(v, 2)}×`} />
      </ControlRow>
      <CurvePicker
        presets={PRESETS}
        current={choice}
        onPick={(c) => load(c)}
        onReset={() => {
          load(choice);
          setHiding(false);
        }}
        onCustom={(c) => load({ id: `custom:${c.label}`, label: c.label, r: c.r, t0: c.t0, t1: c.t1 })}
      />
    </>
  );

  return (
    <ModuleLayout
      id="P2"
      model={model}
      keyIdeas={[
        <><strong>dy/dx = (dy/dt) ÷ (dx/dt).</strong> In a tiny moment dt the particle moves dx across and dy up. The slope of its path is rise over run, dy/dx, and the dt’s cancel. It’s the chain rule: dy/dt = (dy/dx)·(dx/dt).</>,
        <><strong>Horizontal tangent: dy/dt = 0 while dx/dt ≠ 0.</strong> <strong>Vertical tangent: dx/dt = 0 while dy/dt ≠ 0.</strong> If both are 0, the particle has stopped, and the formula says nothing; the curve may have a sharp point there.</>,
        <><strong>The tangent line at t = t₀</strong> goes through (x(t₀), y(t₀)) with slope dy/dx evaluated at t₀: y − y(t₀) = m(x − x(t₀)).</>,
        <><strong>d²y/dx² = [d/dt (dy/dx)] ÷ (dx/dt).</strong> Write dy/dx as a function of t, differentiate it with respect to t, then divide by dx/dt once more. It is not (d²y/dt²) ÷ (d²x/dt²).</>,
        <><strong>dy/dx is a direction, not a speed.</strong> Two particles can move along the same path at different speeds and still have the same dy/dx at each point.</>,
      ]}
      notice={[
        <>Drag <strong>t</strong> along the loop. The tangent line always lies along the velocity arrow, and its slope is the vertical leg over the horizontal leg.</>,
        <>Stop on a green dot. The vertical leg dy/dt vanishes and the tangent is flat. On a purple dot, the horizontal leg vanishes and the tangent is vertical.</>,
        <>Choose the cycloid and go to t = 2π. Both legs shrink to zero: the particle stops, and the curve has a sharp point.</>,
        <>On the circle, compare d²y/dx² with the wrong formula. They don’t even agree in sign.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>The loop: x(t) = t², y(t) = t³ − 3t. At t = 0 the particle is at (0, 0). What does the tangent line look like there?</>}
          options={[
            { id: 'h', label: 'Horizontal' },
            { id: 'v', label: 'Vertical' },
            { id: 's', label: 'Slope −3' },
            { id: 'n', label: 'There’s no tangent line' },
          ]}
          correct="v"
          explanation={<>dx/dt = 2t = 0 at t = 0, but dy/dt = 3t² − 3 = −3. The particle is moving straight down for that instant, so the tangent is vertical. dy/dx = −3/0 is undefined because the line is vertical, not because there’s no line.</>}
          checkHint="Look at the arrows: the horizontal leg has vanished and only the vertical one is left."
          onSetup={() => {
            load(LOOP, 0);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="For d²y/dx², find dy/dx as a function of t, take its derivative with respect to t, then divide by dx/dt." />}
      misconception={{
        claim: '“d²y/dx² = (d²y/dt²) ÷ (d²x/dt²).”',
        disproof: <>Choose the circle and set t = π/4 ≈ 0.79. The true d²y/dx² is −2√2 ≈ −2.83: the top of the circle is concave down. The wrong formula gives +1, which even has the wrong sign.</>,
      }}
      onTheExam={[
        <>“Find the slope of the line tangent to the curve at t = 2”: compute dy/dt and dx/dt at t = 2 and divide. Then write the tangent line in point-slope form using the point (x(2), y(2)).</>,
        <>“At what points is the tangent horizontal?” Solve dy/dt = 0, check that dx/dt ≠ 0 there, then give the (x, y) points.</>,
        <>d²y/dx² questions need the quotient rule on dy/dx (written in t), then one more division by dx/dt.</>,
        <>With only a table of x′(t) and y′(t) values, the slope at that time is just y′(t) ÷ x′(t).</>,
      ]}
    />
  );
}
