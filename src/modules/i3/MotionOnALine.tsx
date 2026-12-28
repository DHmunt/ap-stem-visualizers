import { Line, MovablePoint, Plot, Point, Polygon, Text } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, PlayPause, Readout, Readouts, Slider, useAnimationFrame } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { FunctionPicker } from '../../components/FunctionPicker';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { NumberLine, type Leg } from '../../components/NumberLine';
import { PredictPrompt } from '../../components/PredictPrompt';
import { useFitHeight } from '../../components/useFitHeight';
import {
  accumulationTable, clamp, derivative, fitRange, fmt, fmtSigned, integrate, parseFunction, signChanges, signedRegions, snap,
  type Fn,
} from '../../math';
import { ink, roles } from '../../theme';
import styles from './MotionOnALine.module.css';

interface Choice {
  id: string;
  label: string;
  v: Fn;
  T: number;
}

const preset = (id: string, label: string, expr: string, T: number): Choice => {
  const parsed = parseFunction(expr, ['t']);
  if (!parsed.ok) throw new Error(parsed.error);
  return { id, label, v: parsed.fn, T };
};

const PRESETS: Choice[] = [
  preset('turn', 'v(t) = (t − 1)(t − 3)', '(t-1)(t-3)', 4.5),
  preset('sine', 'v(t) = 2 sin t', '2 sin(t)', 2 * Math.PI),
  preset('decay', 'v(t) = 3e^(−t/2) − 1', '3 e^(-t/2) - 1', 6),
];

const TEX =
  '\\begin{aligned}\\htmlClass{term-pos}{x(t)} &= \\htmlClass{term-x0}{x(0)} + \\htmlClass{term-disp}{\\int_0^t v(s)\\,ds}' +
  '\\\\[4pt] \\htmlClass{term-dist}{\\text{distance}} &= \\htmlClass{term-dist}{\\int_0^t \\lvert v(s)\\rvert\\,ds}\\end{aligned}';

const TERMS: FormulaTerm[] = [
  { key: 'pos', role: 'position', tex: 'x(t)', text: 'Where the particle is at time t: the dot on the number line.' },
  { key: 'x0', role: 'position', tex: 'x(0)', text: 'Where it started. The integral alone can’t tell you this.' },
  { key: 'disp', role: 'area', tex: '\\int_0^t v\\,ds', text: 'Displacement: the signed area under v. Leftward motion cancels rightward motion.' },
  { key: 'dist', role: 'area', tex: '\\int_0^t \\lvert v\\rvert\\,ds', text: 'Distance traveled: the area under |v|, the total length of the arrows.' },
];

export function MotionOnALine() {
  const [choice, setChoice] = useState<Choice>(PRESETS[0]);
  const [t, setT] = useState(2);
  const [x0, setX0] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<'signed' | 'distance'>('signed');
  const [showAvg, setShowAvg] = useState(false);
  const [hiding, setHiding] = useState(false);
  const { active } = useHighlight();
  const height = useFitHeight({ ideal: 230, min: 170, reserve: 560 });

  const v = choice.v;
  const T = choice.T;
  const xView: [number, number] = [-0.03 * T, T * 1.03];
  const absV = useMemo<Fn>(() => (s) => Math.abs(v(s)), [v]);

  const load = (c: Choice, startT?: number) => {
    setChoice(c);
    setT(startT ?? c.T * 0.4);
    setPlaying(false);
  };

  useAnimationFrame(playing, (dt) => {
    setT((prev) => {
      const next = prev + dt * speed * (T / 8);
      if (next >= T) {
        setPlaying(false);
        return T;
      }
      return next;
    });
  });

  // Readouts, straight from the integrator.
  const vt = v(t);
  const at = derivative(v, t);
  const disp = useMemo(() => integrate(v, 0, t), [v, t]);
  const dist = useMemo(() => integrate(absV, 0, t), [absV, t]);
  const avg = t > 1e-9 ? disp / t : vt;
  const position = x0 + disp;

  // Turnarounds split the trip into legs.
  const legs = useMemo<Leg[]>(() => {
    const cuts = [0, ...signChanges(v, 0, t), t];
    const out: Leg[] = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      out.push({ from: x0 + integrate(v, 0, cuts[i]), to: x0 + integrate(v, 0, cuts[i + 1]) });
    }
    return out;
  }, [v, t, x0]);

  // The number line stays put while x(0) moves, so the shift is visible.
  const table = useMemo(() => accumulationTable(v, 0, 0, T), [v, T]);
  const lineRange = useMemo<[number, number]>(() => {
    let lo = 0;
    let hi = 0;
    for (let i = 0; i <= 200; i++) {
      const y = table((T * i) / 200);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const pad = Math.max(0.6, (hi - lo) * 0.08);
    return [lo - 3 - pad, hi + 3 + pad];
  }, [table, T]);

  const yView = useMemo(() => fitRange(v, 0, T), [v, T]);
  const regions = useMemo(() => signedRegions(mode === 'distance' ? absV : v, 0, t), [mode, absV, v, t]);
  const lit = (k: string) => active === k;
  const moving = Math.abs(vt) < 1e-9 ? 'at rest' : vt > 0 ? 'moving right' : 'moving left';
  const speedNote =
    Math.abs(vt) < 1e-9 || Math.abs(at) < 1e-9 ? 'speed not changing right now' : vt * at > 0 ? 'speeding up: v and a share a sign' : 'slowing down: v and a have opposite signs';

  const model = (
    <>
      <div className={styles.panelLabel}>
        <span style={{ color: roles.velocity.text }}>Velocity v(t)</span>, with the{' '}
        <span style={{ color: roles.area.text }}>{mode === 'distance' ? 'area under |v|' : 'signed area under v'}</span> from 0 to t
      </div>
      <Graph x={xView} y={yView} height={height} xName="t" yName="v" label={`Velocity graph of ${choice.label}, shaded from 0 to t = ${fmt(t, 2)}.`}>
        {regions.adds.map((pts, i) => (
          <Polygon key={`a${i}`} points={pts} color={roles.area.stroke} fillOpacity={lit('disp') || lit('dist') ? 0.6 : 0.35} weight={0} />
        ))}
        {regions.subtracts.map((pts, i) => (
          <Polygon key={`s${i}`} points={pts} color={roles.negArea.stroke} fillOpacity={lit('disp') ? 0.6 : 0.35} weight={0} />
        ))}
        {showAvg && t > 1e-6 ? (
          <Polygon
            points={[[0, 0], [0, avg], [t, avg], [t, 0]]}
            color={roles.area2.stroke}
            fillOpacity={0.12}
            weight={2.5}
            strokeStyle="dashed"
          />
        ) : null}
        {mode === 'distance' ? <Plot.OfX y={absV} color={roles.area.stroke} weight={2} style="dashed" /> : null}
        <Plot.OfX y={v} color={roles.velocity.stroke} weight={3} />
        <Line.Segment point1={[t, yView[0]]} point2={[t, yView[1]]} color={ink.muted} weight={1} style="dashed" />
        <Point x={t} y={vt} color={roles.velocity.stroke} />
        <Text x={t} y={yView[1]} attach="ne" attachDistance={6} size={15} color={ink.muted}>
          t
        </Text>
        <MovablePoint
          point={[t, 0]}
          color={ink.ink}
          constrain={([px]) => [clamp(snap(px, 0.01), 0, T), 0]}
          onMove={([px]) => {
            setPlaying(false);
            setT(px);
          }}
        />
      </Graph>

      <div className={styles.panelLabel}>The particle on its number line. Each arrow is one leg of the trip, between turnarounds.</div>
      <NumberLine
        range={lineRange}
        start={x0}
        position={position}
        legs={legs}
        label={`Particle at x = ${fmt(position, 2)}, started at ${fmt(x0, 2)}, after traveling ${fmt(dist, 2)} units.`}
        litStart={lit('x0')}
        litPosition={lit('pos')}
        litDisplacement={lit('disp')}
        litLegs={lit('dist')}
      />

      <Readouts>
        <Readout label="Velocity v(t)" value={fmt(vt)} role="velocity" note={moving} />
        <Readout label="Acceleration v′(t)" value={fmt(at)} note={speedNote} />
        <Readout label="Position x(t)" value={fmt(position)} role="position" highlightKey="pos" note={`x(0) = ${fmt(x0)} plus displacement`} />
        <Readout label="Displacement ∫₀ᵗ v" value={hiding ? '?' : fmtSigned(disp)} role="area" highlightKey="disp" />
        <Readout label="Distance ∫₀ᵗ |v|" value={hiding ? '?' : fmt(dist)} role="area" highlightKey="dist" note={hiding ? 'Hidden until you check your prediction' : `${legs.length} leg${legs.length === 1 ? '' : 's'}`} />
        {showAvg ? <Readout label="Average velocity on [0, t]" value={fmt(avg)} role="area2" note="displacement ÷ t" /> : null}
      </Readouts>

      <ControlRow>
        <PlayPause playing={playing} onToggle={() => {
          if (!playing && t >= T - 1e-6) setT(0);
          setPlaying((p) => !p);
        }} speed={speed} onSpeed={setSpeed} />
        <Slider label="Time t" value={t} min={0} max={T} step={0.01} onChange={(val) => { setPlaying(false); setT(val); }} format={(val) => fmt(val, 2)} />
      </ControlRow>
      <ControlRow>
        <Slider label="Start x(0)" value={x0} min={-3} max={3} step={0.5} onChange={setX0} format={(val) => fmt(val, 1)} highlightKey="x0" />
        <label className={styles.check}>
          <input type="checkbox" checked={mode === 'distance'} onChange={(e) => setMode(e.target.checked ? 'distance' : 'signed')} />
          Shade |v| (distance)
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={showAvg} onChange={(e) => setShowAvg(e.target.checked)} />
          Average velocity
        </label>
      </ControlRow>
      <FunctionPicker
        presets={PRESETS}
        current={choice}
        variables={['t', 'x']}
        onPick={(c) => load(c)}
        onReset={() => {
          load(choice);
          setX0(0);
          setHiding(false);
        }}
        onCustom={(r) => load({ id: `custom:${r.expression}`, label: `v(t) = ${r.expression}`, v: r.fn, T: 5 })}
      />
    </>
  );

  return (
    <ModuleLayout
      id="I3"
      model={model}
      keyIdeas={[
        <><strong>Integrating a rate gives a change.</strong> Velocity is the rate of change of position, so ∫ₐᵇ v(t) dt is the change in position. To know where the particle actually is, add the change to where it started: x(t) = x(0) + ∫₀ᵗ v(s) ds.</>,
        <><strong>Displacement and distance are different integrals.</strong> ∫ v dt is displacement, where leftward motion cancels rightward motion. ∫ |v| dt is the total distance traveled. They match only if the particle never turns around.</>,
        <><strong>The particle turns around where v changes sign</strong>, not just anywhere v = 0. It moves right while v &gt; 0 and left while v &lt; 0.</>,
        <><strong>Speeding up means v and a have the same sign.</strong> Opposite signs mean it is slowing down. Acceleration a = v′ is the slope of the velocity graph, so read its sign from whether v is rising or falling.</>,
        <><strong>Average value is the height of the rectangle with the same area:</strong> f_avg = (1/(b − a)) ∫ₐᵇ f(x) dx. Average velocity is displacement divided by elapsed time.</>,
        <><strong>The same idea works for any rate.</strong> Water in a tank, people in a park: amount at time t = starting amount + ∫ (rate in) − ∫ (rate out).</>,
      ]}
      notice={[
        <>Press <strong>Play</strong> on (t − 1)(t − 3). A new arrow starts each time v crosses zero: at t = 1 and t = 3.</>,
        <>Turn on <strong>Shade |v|</strong>. The purple area flips up and counts as positive, and the distance readout grows while the displacement shrinks.</>,
        <>Drag <strong>Start x(0)</strong>. The whole trip slides along the line, but the displacement and distance don’t change.</>,
        <>Turn on <strong>Average velocity</strong>. The dashed rectangle has exactly the same signed area as the region under v.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>v(t) = 2 sin t for 0 ≤ t ≤ 2π. At t = 2π, where is the particle compared with its start, and how far has it traveled?</>}
          options={[
            { id: 'a', label: 'Back at the start, after traveling 8 units' },
            { id: 'b', label: 'Back at the start, after traveling 0 units' },
            { id: 'c', label: '8 units to the right, after traveling 8 units' },
            { id: 'd', label: '4 units to the right, after traveling 8 units' },
          ]}
          correct="a"
          explanation={
            <>
              The signed area over one full period is 0, so the displacement is 0 and the particle ends where it began. But it
              went 4 units right (the area of one hump of 2 sin t) and 4 units back, so it traveled 8.
            </>
          }
          checkHint="Press Play and watch the two arrows, then read the displacement and distance."
          onSetup={() => {
            load(PRESETS[1], 0);
            setX0(0);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={
        <FormulaLink
          tex={TEX}
          terms={TERMS}
          caption="If the particle never turns around, the two integrals agree. Every turnaround is where they part ways."
        />
      }
      misconception={{
        claim: '“∫₀ᵀ v(t) dt is the distance the particle traveled.”',
        disproof: (
          <>
            Choose (t − 1)(t − 3) and set t = 4.5. The displacement is 3.375, but the particle turned around twice and traveled
            about 6.04. The integral of v only tells you where it ended up relative to its start.
          </>
        ),
      }}
      onTheExam={[
        <>“Find the total distance traveled”: integrate |v(t)| on your calculator. By hand, split the integral at every time v changes sign and add the absolute values.</>,
        <>“Find the position at t = 4”: x(0) + ∫₀⁴ v(t) dt. Leaving off the starting position is the most common lost point.</>,
        <>“Is the speed increasing at t = 2?” Find v(2) and a(2), compare their signs, and say so: “v(2) &lt; 0 and a(2) &lt; 0, so the speed is increasing.”</>,
        <>Rate-in, rate-out questions: the amount is greatest where (rate in − rate out) changes from positive to negative. Check the endpoints too.</>,
      ]}
    />
  );
}
