import { Line, MovablePoint, Plot, Point, Polygon, Vector } from 'mafs';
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
import { accumulationTable, curveBounds, fitRange, fmt, fmtSigned, integrate, signedRegions, snap, type Fn, type Vec2 } from '../../math';
import { ink, roles } from '../../theme';
import styles from '../../components/shared.module.css';

interface Motion {
  id: string;
  label: string;
  v1: Fn;
  v2: Fn;
  start: Vec2;
  T: number;
}

const { sin, cos, PI } = Math;

const PRESETS: Motion[] = [
  { id: 'circle', label: 'v(t) = ⟨−sin t, cos t⟩, starting at (1, 0)', v1: (t) => -sin(t), v2: (t) => cos(t), start: [1, 0], T: 2 * PI },
  { id: 'ball', label: 'v(t) = ⟨2, 4 − 2t⟩, starting at (0, 0)', v1: () => 2, v2: (t) => 4 - 2 * t, start: [0, 0], T: 4 },
  { id: 'wiggle', label: 'v(t) = ⟨2 cos t, 0.5⟩, starting at (0, 0)', v1: (t) => 2 * cos(t), v2: () => 0.5, start: [0, 0], T: 2 * PI },
];

const TEX =
  '\\htmlClass{term-r}{\\vec r(t)} = \\htmlClass{term-r0}{\\vec r(0)} + \\htmlClass{term-disp}{\\int_0^t \\vec v(s)\\,ds}' +
  '\\qquad \\htmlClass{term-dist}{\\text{distance} = \\int_0^t \\lvert \\vec v(s)\\rvert\\,ds}';

const TERMS: FormulaTerm[] = [
  { key: 'r', role: 'position', tex: '\\vec r(t)', text: 'Where the particle is now.' },
  { key: 'r0', role: 'position', tex: '\\vec r(0)', text: 'Where it started: the draggable point. It’s the vector version of +C.' },
  { key: 'disp', role: 'area', tex: '\\int_0^t \\vec v\\,ds', text: 'Displacement: integrate each component. Its x-part is the area under v₁; its y-part is the area under v₂.' },
  { key: 'dist', role: 'velocity', tex: '\\int_0^t \\lvert\\vec v\\rvert\\,ds', text: 'Distance traveled: the integral of speed, the length of the path traced so far.' },
];

export function VelocityToPosition() {
  const { active } = useHighlight();
  const [m, setM] = useState<Motion>(PRESETS[0]);
  const [start, setStart] = useState<Vec2>(PRESETS[0].start);
  const [hiding, setHiding] = useState(false);
  const { t, setT, scrub, playing, setPlaying, toggle, speed, setSpeed } = useTimeline(0, m.T, m.T * 0.3, 10);
  const height = useFitHeight({ ideal: 330, min: 230, reserve: 540 });

  const A1 = useMemo(() => accumulationTable(m.v1, 0, 0, m.T), [m]);
  const A2 = useMemo(() => accumulationTable(m.v2, 0, 0, m.T), [m]);
  const view = useMemo(() => {
    const b = curveBounds((s) => [m.start[0] + A1(s), m.start[1] + A2(s)], 0, m.T, 0.3);
    return { x: [b.x[0] - 0.5, b.x[1] + 0.5] as [number, number], y: [b.y[0] - 0.5, b.y[1] + 0.5] as [number, number] };
  }, [m, A1, A2]);
  const pathAt = (s: number): Vec2 => [start[0] + A1(s), start[1] + A2(s)];

  // Readouts from the integrator.
  const dx = useMemo(() => integrate(m.v1, 0, t), [m, t]);
  const dy = useMemo(() => integrate(m.v2, 0, t), [m, t]);
  const dist = useMemo(() => integrate((s) => Math.hypot(m.v1(s), m.v2(s)), 0, t), [m, t]);
  const pos: Vec2 = [start[0] + dx, start[1] + dy];
  const vNow: Vec2 = [m.v1(t), m.v2(t)];
  const lit = (k: string) => active === k;

  const y1 = useMemo(() => fitRange(m.v1, 0, m.T), [m]);
  const y2 = useMemo(() => fitRange(m.v2, 0, m.T), [m]);
  const reg1 = useMemo(() => signedRegions(m.v1, 0, t), [m, t]);
  const reg2 = useMemo(() => signedRegions(m.v2, 0, t), [m, t]);

  const load = (next: Motion, startT?: number) => {
    setM(next);
    setStart(next.start);
    setPlaying(false);
    setT(startT ?? next.T * 0.3);
  };

  const small = (fn: Fn, yr: [number, number], reg: ReturnType<typeof signedRegions>, name: string, color: string) => (
    <Graph x={[0, m.T]} y={yr} height={140} xName="t" yName={name} label={`Graph of ${name} against t, shaded from 0 to t.`}>
      {reg.adds.map((pts, i) => (
        <Polygon key={`a${i}`} points={pts} color={roles.area.stroke} fillOpacity={lit('disp') ? 0.6 : 0.35} weight={0} />
      ))}
      {reg.subtracts.map((pts, i) => (
        <Polygon key={`s${i}`} points={pts} color={roles.negArea.stroke} fillOpacity={lit('disp') ? 0.6 : 0.35} weight={0} />
      ))}
      <Plot.OfX y={fn} domain={[0, m.T]} color={color} weight={2.5} />
      <Line.Segment point1={[t, yr[0]]} point2={[t, yr[1]]} color={ink.muted} weight={1} style="dashed" />
    </Graph>
  );

  const model = (
    <>
      <div className={styles.panelLabel}>
        The path, rebuilt from its velocity. Drag the <strong>start point</strong>; the{' '}
        <span style={{ color: roles.area.text }}>displacement arrow</span> runs from it to the particle.
      </div>
      <Graph x={view.x} y={view.y} height={height} equalScale label={`Path from velocity ${m.label} at t = ${fmt(t, 2)}.`}>
        <Plot.Parametric t={[0, m.T]} xy={pathAt} color={ink.trace} weight={2} />
        <Plot.Parametric t={[0, Math.max(t, 1e-6)]} xy={pathAt} color={roles.velocity.stroke} weight={lit('dist') ? 5 : 3} />
        {Math.hypot(dx, dy) > 1e-3 ? <Vector tail={start} tip={pos} color={roles.area.stroke} weight={lit('disp') ? 6 : 4} /> : null}
        {Math.hypot(...vNow) > 1e-6 ? <Vector tail={pos} tip={[pos[0] + vNow[0] * 0.4, pos[1] + vNow[1] * 0.4]} color={roles.velocity.stroke} weight={2.5} /> : null}
        <Point x={pos[0]} y={pos[1]} color={ink.ink} />
        <MovablePoint
          point={start}
          color={ink.ink}
          constrain={([px, py]) => [snap(px, 0.25), snap(py, 0.25)]}
          onMove={(pt) => setStart(pt as Vec2)}
        />
      </Graph>

      <div className={styles.twoUp}>
        <div>
          <div className={styles.panelLabel}>
            v₁(t): its area is the change in x
          </div>
          {small(m.v1, y1, reg1, 'v₁', roles.f.stroke)}
        </div>
        <div>
          <div className={styles.panelLabel}>
            v₂(t): its area is the change in y
          </div>
          {small(m.v2, y2, reg2, 'v₂', roles.g.stroke)}
        </div>
      </div>

      <Readouts>
        <Readout label="Position r(t)" value={`⟨${fmt(pos[0], 3)}, ${fmt(pos[1], 3)}⟩`} role="position" highlightKey="r" note={`start ${'⟨'}${fmt(start[0], 2)}, ${fmt(start[1], 2)}⟩ + displacement`} />
        <Readout label="Displacement ∫₀ᵗ v" value={hiding ? '?' : `⟨${fmtSigned(dx, 3)}, ${fmtSigned(dy, 3)}⟩`} role="area" highlightKey="disp" note={hiding ? 'Hidden until you check your prediction' : `length ${fmt(Math.hypot(dx, dy))}`} />
        <Readout label="Distance traveled ∫₀ᵗ |v|" value={hiding ? '?' : fmt(dist)} role="velocity" highlightKey="dist" />
        <Readout label="Speed |v(t)|" value={fmt(Math.hypot(...vNow))} role="velocity" />
      </Readouts>

      <ControlRow>
        <PlayPause playing={playing} onToggle={toggle} speed={speed} onSpeed={setSpeed} />
        <Slider label="Time t" value={t} min={0} max={m.T} step={m.T / 500} onChange={scrub} format={(val) => fmt(val, 2)} />
      </ControlRow>
      <CurvePicker
        presets={PRESETS}
        current={m}
        label="Velocity"
        names={['v₁(t)', 'v₂(t)']}
        onPick={(c) => load(c)}
        onReset={() => {
          load(m);
          setHiding(false);
        }}
        onCustom={(c) =>
          load({ id: `custom:${c.label}`, label: `v(t) = ${c.label}, starting at (0, 0)`, v1: (s) => c.r(s)[0], v2: (s) => c.r(s)[1], start: [0, 0], T: Math.max(0.5, c.t1) })
        }
      />
    </>
  );

  return (
    <ModuleLayout
      id="V2"
      model={model}
      keyIdeas={[
        <><strong>Integrate each component.</strong> If v(t) = ⟨v₁(t), v₂(t)⟩, then r(t) = r(0) + ⟨∫₀ᵗ v₁(s) ds, ∫₀ᵗ v₂(s) ds⟩. It’s the motion-on-a-line idea, done twice.</>,
        <><strong>The starting point is the +C.</strong> Velocity fixes the shape of the path but not where it is. Moving the start slides the whole path without changing it.</>,
        <><strong>Displacement is a vector:</strong> ∫₀ᵗ v(s) ds. Its x-part is the signed area under v₁, and its y-part is the signed area under v₂.</>,
        <><strong>Distance traveled is a number:</strong> ∫₀ᵗ |v(s)| ds = ∫₀ᵗ √(v₁² + v₂²) ds, the integral of speed. It’s the arc length of the path traced, with retraced parts counted again.</>,
        <><strong>|displacement| ≤ distance traveled.</strong> They’re equal only if the particle moves in a straight line without turning back.</>,
      ]}
      notice={[
        <>Drag the <strong>start point</strong>. The path moves as a unit; the displacement and distance readouts don’t change.</>,
        <>Press <strong>Play</strong> on the circle and watch the small graphs. The orange and purple areas under v₁ and v₂ are exactly the two parts of the displacement arrow.</>,
        <>Let the circle finish at t = 2π. The displacement arrow shrinks to nothing, but the distance traveled is 2π.</>,
        <>Choose the wiggle. The particle zigzags sideways, so the distance grows much faster than the displacement.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>v(t) = ⟨−sin t, cos t⟩ and the particle starts at (1, 0). At t = 2π, what are its displacement and the distance it has traveled?</>}
          options={[
            { id: 'a', label: 'Displacement ⟨0, 0⟩, distance 2π' },
            { id: 'b', label: 'Displacement ⟨0, 0⟩, distance 0' },
            { id: 'c', label: 'Displacement ⟨2π, 0⟩, distance 2π' },
            { id: 'd', label: 'Displacement ⟨1, 0⟩, distance 2π' },
          ]}
          correct="a"
          explanation={<>Integrating gives r(t) = ⟨cos t, sin t⟩: one trip around the unit circle, back to (1, 0). The displacement is the zero vector. The speed is always 1, so the distance is 1 × 2π = 2π.</>}
          checkHint="Press Play and watch the displacement arrow grow, swing around and vanish."
          onSetup={() => {
            load(PRESETS[0], 0);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="Given the position at some other time, integrate from that time instead: r(3) = r(1) + ∫₁³ v(t) dt." />}
      misconception={{
        claim: '“Distance traveled is the length of the displacement, |∫ v dt|.”',
        disproof: <>On the circle at t = 2π, |∫v dt| = 0, but the particle went all the way around: 2π units. Distance needs the speed inside the integral, |v|, before you integrate.</>,
      }}
      onTheExam={[
        <>“The particle is at (2, 5) when t = 1. Find its position at t = 3”: x(3) = 2 + ∫₁³ v₁(t) dt and y(3) = 5 + ∫₁³ v₂(t) dt. Integrate from the time you’re given, not from 0.</>,
        <>“Find the total distance traveled from t = 0 to t = 3”: ∫₀³ √(v₁² + v₂²) dt on the calculator.</>,
        <>“Distance between the particle and the origin” is |r(t)| at that moment. That’s a different question from distance traveled.</>,
        <>A typical BC particle question combines all of it: speed, distance traveled, position, the slope of the path, and whether the particle is moving left or right.</>,
      ]}
    />
  );
}
