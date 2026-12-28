import { Line, MovablePoint, Plot, Point, Polygon, Text } from 'mafs';
import { useMemo, useRef, useState } from 'react';
import { ControlRow, PlayPause, Readout, Readouts, useAnimationFrame } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { FunctionPicker } from '../../components/FunctionPicker';
import { useFitHeight } from '../../components/useFitHeight';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import {
  accumulationTable, clamp, derivative, fitRange, fmt, fmtSigned, integrate, parseFunction, signedRegions, snap,
  type Fn,
} from '../../math';
import { ink, roles } from '../../theme';
import styles from './Accumulation.module.css';

interface Choice {
  id: string;
  label: string;
  fn: Fn;
  a0: number;
  view: [number, number];
  /** Optional y-range for the top graph, when fitting the whole curve would flatten the interesting part. */
  yTop?: [number, number];
  /** A known antiderivative, for checking FTC part 2. */
  F?: { fn: Fn; label: string };
}

const preset = (id: string, label: string, expr: string, a0: number, view: [number, number], yTop?: [number, number]): Choice => {
  const parsed = parseFunction(expr, ['t']);
  if (!parsed.ok) throw new Error(parsed.error);
  return { id, label, fn: parsed.fn, a0, view, yTop };
};

const PRESETS: Choice[] = [
  { ...preset('cos', 'f(t) = cos t', 'cos(t)', 0, [-0.5, 7]), F: { fn: Math.sin, label: 'F(t) = sin t' } },
  {
    ...preset('quad', 'f(t) = ½(t − 1)(t − 3)', '0.5(t-1)(t-3)', 0, [-0.3, 5.3], [-1, 2.6]),
    F: { fn: (t: number) => 0.5 * (t ** 3 / 3 - 2 * t * t + 3 * t), label: 'F(t) = ½(t³/3 − 2t² + 3t)' },
  },
  preset('gauss', 'f(t) = e^(−t²), which has no formula antiderivative', 'e^(-t^2)', 0, [-3.5, 3.5]),
];

const TEX =
  '\\htmlClass{term-slope}{\\frac{d}{dx}}\\htmlClass{term-A}{\\int_a^x f(t)\\,dt}\\;=\\;\\htmlClass{term-height}{f(x)}';

const TERMS: FormulaTerm[] = [
  { key: 'slope', role: 'rate', tex: '\\frac{d}{dx}', text: 'The slope of A at x: how fast the collected area is changing there.' },
  { key: 'A', role: 'area', tex: '\\int_a^x f(t)\\,dt', text: 'A(x): the signed area under f from a to x, graphed below.' },
  { key: 'height', role: 'rate', tex: 'f(x)', text: 'The height of f at x. It is green because it is also a rate: the slope of A.' },
];

/** Keeps the lower graph's y-axis still while a is dragged: it only grows, and resets for a new function. */
function useStableRange(key: string, next: [number, number]): [number, number] {
  const ref = useRef<{ key: string; range: [number, number] } | null>(null);
  if (!ref.current || ref.current.key !== key) ref.current = { key, range: next };
  const r = ref.current.range;
  const merged: [number, number] = [Math.min(r[0], next[0]), Math.max(r[1], next[1])];
  ref.current.range = merged;
  return merged;
}

export function Accumulation() {
  const [choice, setChoice] = useState<Choice>(PRESETS[0]);
  const [a, setA] = useState(PRESETS[0].a0);
  const [x, setX] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const { active } = useHighlight();
  const graphHeight = useFitHeight({ ideal: 240, min: 170, reserve: 440, count: 2 });

  const f = choice.fn;
  const [lo, hi] = choice.view;
  const width = hi - lo;
  const step = 0.05;

  const load = (c: Choice, startX?: number) => {
    setChoice(c);
    setA(c.a0);
    setX(startX ?? c.a0 + (c.view[1] - c.a0) * 0.25);
    setPlaying(false);
  };

  useAnimationFrame(playing, (dt) => {
    setX((prev) => {
      const next = prev + dt * speed * (width / 9);
      if (next >= hi) {
        setPlaying(false);
        return hi;
      }
      return next;
    });
  });

  const togglePlay = () => {
    if (!playing && x >= hi - 1e-6) setX(a);
    setPlaying((p) => !p);
  };

  // Numbers shown in readouts come straight from integrate and derivative.
  const fx = f(x);
  const Ax = useMemo(() => integrate(f, a, x), [f, a, x]);
  const slopeA = useMemo(() => derivative((t) => integrate(f, a, t), x, 1e-4), [f, a, x]);
  const shift = useMemo(() => -integrate(f, choice.a0, a), [f, choice.a0, a]);
  const moved = Math.abs(a - choice.a0) > 1e-9;

  // Fast tables for drawing curves.
  const A = useMemo(() => accumulationTable(f, a, lo, hi), [f, a, lo, hi]);
  const A0 = useMemo(() => accumulationTable(f, choice.a0, lo, hi), [f, choice.a0, lo, hi]);
  const regions = useMemo(() => signedRegions(f, a, x), [f, a, x]);

  const topY = useMemo(() => choice.yTop ?? fitRange(f, lo, hi), [choice.yTop, f, lo, hi]);
  const bottomY = useStableRange(choice.id, useMemo(() => fitRange(A, lo, hi), [A, lo, hi]));

  const tangentHalf = width * 0.07;
  const lit = (key: string) => active === key;
  const areaOpacity = lit('A') ? 0.6 : 0.35;
  const backwards = x < a - 1e-9;

  const model = (
    <>
      <div className={styles.panelLabel}>
        <span style={{ color: roles.f.text }}>f(t)</span> with the area from a to x
      </div>
      <Graph x={[lo, hi]} y={topY} height={graphHeight} xName="t" yName="f" label={`Graph of ${choice.label}, shaded from a = ${fmt(a)} to x = ${fmt(x)}.`}>
        {regions.adds.map((pts, i) => (
          <Polygon key={`p${i}`} points={pts} color={roles.area.stroke} fillOpacity={areaOpacity} weight={0} />
        ))}
        {regions.subtracts.map((pts, i) => (
          <Polygon key={`n${i}`} points={pts} color={roles.negArea.stroke} fillOpacity={areaOpacity} weight={0} />
        ))}
        <Plot.OfX y={f} color={roles.f.stroke} weight={3} />
        {Number.isFinite(fx) ? (
          <>
            <Line.Segment point1={[x, 0]} point2={[x, fx]} color={roles.rate.stroke} weight={lit('height') ? 7 : 4} />
            <Text x={x} y={fx} attach={fx >= 0 ? 'se' : 'ne'} attachDistance={8} size={17} color={roles.rate.text}>
              f(x)
            </Text>
          </>
        ) : null}
        <Text x={a} y={0} attach="s" attachDistance={30} size={18} color={ink.ink}>
          a
        </Text>
        <Text x={x} y={0} attach="s" attachDistance={30} size={18} color={ink.ink}>
          x
        </Text>
        <MovablePoint point={[a, 0]} color={ink.ink} constrain={([px]) => [clamp(snap(px, step), lo, hi), 0]} onMove={([px]) => setA(px)} />
        <MovablePoint point={[x, 0]} color={ink.ink} constrain={([px]) => [clamp(snap(px, step), lo, hi), 0]} onMove={([px]) => { setPlaying(false); setX(px); }} />
      </Graph>

      <div className={styles.panelLabel}>
        <span style={{ color: roles.area.text }}>A(x)</span>, the area collected so far, with its{' '}
        <span style={{ color: roles.rate.text }}>tangent line</span> at x
      </div>
      <Graph x={[lo, hi]} y={bottomY} height={graphHeight} yName="A" label={`Graph of A(x). At x = ${fmt(x)}, A = ${fmt(Ax)} and its slope is ${fmt(slopeA)}.`}>
        {moved ? (
          <>
            <Plot.OfX y={A0} color={roles.area.stroke} weight={2} opacity={0.55} style="dashed" />
            <Text x={hi} y={A0(hi)} attach="w" attachDistance={8} size={15} color={roles.area.text}>
              {`a = ${fmt(choice.a0, 2)}`}
            </Text>
            <Line.Segment point1={[x, A0(x)]} point2={[x, A(x)]} color={ink.muted} weight={1.5} style="dashed" />
          </>
        ) : null}
        {showAll ? <Plot.OfX y={A} color={roles.area.stroke} weight={2} opacity={0.4} /> : null}
        <Plot.OfX y={A} domain={[Math.min(a, x), Math.max(a, x)]} color={roles.area.stroke} weight={lit('A') ? 5 : 3.5} />
        {Number.isFinite(Ax) && Number.isFinite(fx) ? (
          <Line.Segment
            point1={[x - tangentHalf, Ax - fx * tangentHalf]}
            point2={[x + tangentHalf, Ax + fx * tangentHalf]}
            color={roles.rate.stroke}
            weight={lit('slope') ? 7 : 4}
          />
        ) : null}
        {Number.isFinite(Ax) ? (
          <>
            <Point x={x} y={Ax} color={roles.area.stroke} />
            <MovablePoint
              point={[x, A(x)]}
              color={roles.area.stroke}
              constrain={([px]) => {
                const nx = clamp(snap(px, step), lo, hi);
                return [nx, A(nx)];
              }}
              onMove={([px]) => { setPlaying(false); setX(px); }}
            />
          </>
        ) : null}
      </Graph>

      <p className={styles.status} aria-live="polite">
        {!Number.isFinite(Ax)
          ? 'f is not defined everywhere between a and x, so A(x) is undefined here.'
          : backwards
            ? 'x is left of a, so the area counts backward: area above the axis now subtracts.'
            : 'Drag x on either graph, or press Play. Drag a to change where the collecting starts.'}
      </p>

      <Readouts>
        <Readout label="Height of f at x" value={fmt(fx)} role="rate" highlightKey="height" />
        <Readout label="Slope of A at x" value={fmt(slopeA)} role="rate" highlightKey="slope" note="Same number as the height" />
        <Readout label="A(x), area from a to x" value={fmt(Ax)} role="area" highlightKey="A" note={`x = ${fmt(x, 2)}, a = ${fmt(a, 2)}`} />
        {choice.F ? (
          <Readout
            label="FTC 2: F(x) − F(a)"
            value={fmt(choice.F.fn(x) - choice.F.fn(a))}
            role="area"
            note={`${choice.F.label}. Same as A(x).`}
          />
        ) : (
          <Readout label="FTC 2: F(x) − F(a)" value="no formula" note="A(x) is itself the antiderivative" />
        )}
        {moved ? (
          <Readout label="Gap to the dashed curve" value={fmtSigned(shift)} note="The same at every x: this is +C" />
        ) : null}
      </Readouts>

      <ControlRow>
        <PlayPause playing={playing} onToggle={togglePlay} speed={speed} onSpeed={setSpeed} />
        <label className={styles.check}>
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          Show all of A
        </label>
      </ControlRow>
      <FunctionPicker
        presets={PRESETS}
        current={choice}
        variables={['t', 'x']}
        onPick={(c) => load(c)}
        onReset={() => {
          load(choice);
          setShowAll(false);
        }}
        onCustom={(r) => load({ id: `custom:${r.expression}`, label: `f(t) = ${r.expression}`, fn: r.fn, a0: 0, view: [-1, 6] })}
      />
    </>
  );

  return (
    <ModuleLayout
      id="I2"
      model={model}
      keyIdeas={[
        <><strong>A(x) = ∫ₐˣ f(t) dt is a function of x.</strong> It gives the signed area collected from a up to x. The t inside is only a placeholder; x is the input.</>,
        <><strong>FTC part 1: A′(x) = f(x).</strong> Moving x a sliver dx adds about f(x)·dx of area, so A grows at the rate f(x). With a function as the upper limit, the chain rule joins in: d/dx ∫ from a to g(x) of f(t) dt = f(g(x))·g′(x).</>,
        <><strong>Read A from the graph of f.</strong> A increases where f is positive and decreases where f is negative. A has a local maximum where f changes from positive to negative, and a local minimum where f changes from negative to positive. A is concave up where f is increasing.</>,
        <><strong>FTC part 2: ∫ₐᵇ f(x) dx = F(b) − F(a)</strong> for any antiderivative F. All antiderivatives differ from A by a constant, and the constant cancels when you subtract.</>,
        <><strong>Moving the starting point a only shifts A up or down.</strong> That constant shift is the +C in an antiderivative.</>,
        <><strong>Every continuous f has an antiderivative</strong>, even e<sup>−t²</sup>, which has none made of familiar functions. A(x) itself is one.</>,
      ]}
      onTheExam={[
        <>Given a graph of f and g(x) = ∫ from a to x of f(t) dt: find g at a point by adding and subtracting the areas of triangles, rectangles and semicircles. If x is left of a, the integral runs backward and the sign flips.</>,
        <>Absolute extrema of g on a closed interval: check the points where f changes sign and both endpoints. A local maximum is not always the absolute one.</>,
        <>g″(x) = f′(x), so the concavity of g comes from whether the graph of f is going up or down.</>,
        <>Justify in words that mention f: “g′(x) = f(x) changes from positive to negative at x = 1, so g has a relative maximum there.”</>,
      ]}
      notice={[
        <>Drag <strong>x</strong> slowly. The green height of f and the green slope of A are always the same number.</>,
        <>Where f is above the axis, A rises. Where f dips below, the purple area subtracts and A falls.</>,
        <>Drag x to a spot where f crosses zero. The tangent to A is flat there: A has a peak or a valley.</>,
        <>Drag <strong>a</strong>. The A curve slides up or down, but its shape and every slope stay the same. That constant shift is the +C.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>f(t) = ½(t − 1)(t − 3) and a = 0. For x between 0 and 5, where is A(x) highest?</>}
          options={[
            { id: '1', label: 'x = 1' },
            { id: '2', label: 'x = 2' },
            { id: '3', label: 'x = 3' },
            { id: '5', label: 'x = 5' },
          ]}
          correct="5"
          explanation={
            <>
              A has a local peak at x = 1, where f changes from positive to negative, but only 2/3 of area has piled up by then.
              After x = 3, f is positive again and A climbs to 10/3 by x = 5. Always check the endpoints.
            </>
          }
          checkHint="Press Play and watch A rise, dip, then climb past its first peak."
          onSetup={() => {
            load(PRESETS[1], 0);
            setShowAll(false);
          }}
          onReveal={() => {}}
        />
      }
      math={
        <FormulaLink
          tex={TEX}
          terms={TERMS}
          caption={
            <>
              Moving x a little, by dx, adds a thin slice of area about f(x)·dx, so A changes at the rate f(x). This holds even for
              e<sup>−t²</sup>, which has no antiderivative made of familiar functions: A is still a perfectly good function, and its slope
              is still f.
            </>
          }
        />
      }
      misconception={{
        claim: '“A(x) is largest where f(x) is largest.”',
        disproof: (
          <>
            Choose cos t and put x at 0. f is at its highest there, but A is 0. A keeps growing as long as f is positive and peaks
            at x = π/2, where f reaches zero. The height of f tells you how fast A is changing, not how big A is.
          </>
        ),
      }}
    />
  );
}
