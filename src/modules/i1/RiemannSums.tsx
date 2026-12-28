import { MovablePoint, Plot, Point, Polygon, Line, Text } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, Readout, Readouts, Segmented, Slider } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { FunctionPicker } from '../../components/FunctionPicker';
import { useFitHeight } from '../../components/useFitHeight';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import {
  clamp, fitRange, fmt, fmtSigned, integrate, parseFunction, riemannSum, signedRegions, snap,
  type Fn, type RiemannMethod,
} from '../../math';
import { ink, roles } from '../../theme';
import styles from './RiemannSums.module.css';

interface Choice {
  id: string;
  label: string;
  fn: Fn;
  a0: number;
  b0: number;
}

const preset = (id: string, label: string, expr: string, a0: number, b0: number): Choice => {
  const parsed = parseFunction(expr);
  if (!parsed.ok) throw new Error(parsed.error);
  return { id, label, fn: parsed.fn, a0, b0 };
};

const PRESETS: Choice[] = [
  preset('square', 'x² on [0, 2]', 'x^2', 0, 2),
  preset('recip', '1/x on [1, 4]', '1/x', 1, 4),
  preset('sine', 'sin x on [0, 3π/2]', 'sin(x)', 0, (3 * Math.PI) / 2),
  preset('cap', '4 − x² on [−1, 2]', '4 - x^2', -1, 2),
];

const METHODS: { value: RiemannMethod; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'midpoint', label: 'Midpoint' },
  { value: 'trapezoid', label: 'Trapezoid' },
];

const TEX =
  '\\htmlClass{term-n}{\\lim_{n\\to\\infty}}\\,\\htmlClass{term-sum}{\\sum_{i=1}^{n}}\\,' +
  '\\htmlClass{term-height}{f(x_i^*)}\\,\\htmlClass{term-dx}{\\Delta x}' +
  '\\;=\\;\\htmlClass{term-area}{\\int_a^b f(x)\\,dx}';

const TERMS: FormulaTerm[] = [
  { key: 'n', tex: '\\lim_{n\\to\\infty}', text: 'Let the number of pieces, n, grow without bound.' },
  { key: 'sum', role: 'area', tex: '\\sum_{i=1}^{n}', text: 'Add up all n pieces.' },
  { key: 'height', role: 'f', tex: 'f(x_i^*)', text: 'Height of piece i: f at its sample point — the left edge, right edge or middle.' },
  { key: 'dx', tex: '\\Delta x', text: 'Width of every piece: Δx = (b − a)/n.' },
  { key: 'area', role: 'area', tex: '\\int_a^b f(x)\\,dx', text: 'The exact signed area the sums close in on.' },
];

function errorWord(err: number): string {
  if (!Number.isFinite(err)) return '';
  if (Math.abs(err) < 1e-9) return 'matches the exact value';
  return err > 0 ? 'overestimate' : 'underestimate';
}

function Model({
  choice, a, b, n, method, hiding, setA, setB,
}: {
  choice: Choice; a: number; b: number; n: number; method: RiemannMethod; hiding: boolean;
  setA: (v: number) => void; setB: (v: number) => void;
}) {
  const { active } = useHighlight();
  const [hovered, setHovered] = useState<number | null>(null);
  const f = choice.fn;

  const span = choice.b0 - choice.a0;
  const xView: [number, number] = [choice.a0 - 0.2 * span, choice.b0 + 0.2 * span];
  const yView = useMemo(() => fitRange(f, choice.a0, choice.b0), [f, choice.a0, choice.b0]);

  const result = useMemo(() => riemannSum(f, a, b, n, method), [f, a, b, n, method]);
  const exact = useMemo(() => integrate(f, a, b), [f, a, b]);
  const regions = useMemo(() => (active === 'area' ? signedRegions(f, a, b) : null), [active, f, a, b]);
  const err = result.total - exact;
  const thin = n > 50;

  const piece = hovered !== null ? result.pieces[hovered] : null;
  const height = useFitHeight({ ideal: 380, min: 240, reserve: 330 });
  const gap = Math.max(0.05, span / 40);
  const step = span <= 4 ? 0.05 : 0.1;

  return (
    <>
      <Graph
        x={xView}
        y={yView}
        height={height}
        label={`Graph of ${choice.label} with ${n} ${method} pieces from ${fmt(a)} to ${fmt(b)}.`}
      >
        {regions
          ? [...regions.adds.map((pts, i) => (
              <Polygon key={`ra${i}`} points={pts} color={roles.area.stroke} fillOpacity={0.45} weight={0} />
            )),
            ...regions.subtracts.map((pts, i) => (
              <Polygon key={`rs${i}`} points={pts} color={roles.negArea.stroke} fillOpacity={0.45} weight={0} />
            ))]
          : null}

        {result.pieces.map((p, i) => {
          if (!Number.isFinite(p.height) || (method === 'trapezoid' && !(Number.isFinite(p.y0) && Number.isFinite(p.y1)))) return null;
          const pts: [number, number][] =
            method === 'trapezoid'
              ? [[p.x0, 0], [p.x0, p.y0], [p.x1, p.y1], [p.x1, 0]]
              : [[p.x0, 0], [p.x0, p.height], [p.x1, p.height], [p.x1, 0]];
          const role = p.area >= 0 ? 'area' : 'negArea';
          const strong = active === 'sum' || hovered === i;
          return (
            <Polygon
              key={i}
              points={pts}
              color={roles[role].stroke}
              fillOpacity={active === 'area' ? 0.06 : strong ? 0.55 : 0.28}
              strokeOpacity={active === 'area' ? 0.35 : 1}
              weight={thin ? 0.6 : 1.5}
              svgPolygonProps={{
                onMouseEnter: () => setHovered(i),
                onMouseLeave: () => setHovered(null),
                style: { cursor: 'help' },
              }}
            />
          );
        })}

        {active === 'height' &&
          result.pieces.map((p, i) =>
            Number.isFinite(p.height) ? (
              <Line.Segment key={`h${i}`} point1={[p.sampleX, 0]} point2={[p.sampleX, p.height]} color={roles.f.stroke} weight={thin ? 1.5 : 3.5} />
            ) : null,
          )}

        {active === 'dx' &&
          result.pieces.map((p, i) => (
            <Line.Segment key={`w${i}`} point1={[p.x0, 0]} point2={[p.x1, 0]} color={i % 2 ? ink.muted : ink.ink} weight={6} />
          ))}

        <Plot.OfX y={f} color={roles.f.stroke} weight={3} />

        {!thin && method !== 'trapezoid'
          ? result.pieces.map((p, i) =>
              Number.isFinite(p.height) ? <Point key={`s${i}`} x={p.sampleX} y={p.height} color={roles.f.stroke} /> : null,
            )
          : null}

        <Text x={a} y={0} attach="s" attachDistance={30} size={18} color={ink.ink}>
          a
        </Text>
        <Text x={b} y={0} attach="s" attachDistance={30} size={18} color={ink.ink}>
          b
        </Text>
        <MovablePoint
          point={[a, 0]}
          color={ink.ink}
          constrain={([x]) => [clamp(snap(x, step), xView[0], b - gap), 0]}
          onMove={([x]) => setA(x)}
        />
        <MovablePoint
          point={[b, 0]}
          color={ink.ink}
          constrain={([x]) => [clamp(snap(x, step), a + gap, xView[1]), 0]}
          onMove={([x]) => setB(x)}
        />
      </Graph>

      <p className={styles.hover} aria-live="polite">
        {piece ? (
          <>
            Piece {hovered! + 1} of {n}: height{' '}
            <strong style={{ color: roles.f.text }}>{fmt(piece.height)}</strong> × width <strong>{fmt(result.dx)}</strong> ={' '}
            <strong style={{ color: roles[piece.area >= 0 ? 'area' : 'negArea'].text }}>{fmt(piece.area)}</strong>
          </>
        ) : (
          'Point at a rectangle to see its height × width. Drag the dots on the axis to move a and b.'
        )}
      </p>

      <Readouts>
        <Readout label="Width Δx = (b − a)/n" value={fmt(result.dx)} highlightKey="dx" />
        <Readout label={`${METHODS.find((m) => m.value === method)!.label} sum`} value={fmt(result.total)} role="area" highlightKey="sum" />
        <Readout
          label="Exact ∫ from a to b"
          value={hiding ? '?' : fmt(exact)}
          role="area"
          highlightKey="area"
          note={hiding ? 'Hidden until you check your prediction' : undefined}
        />
        <Readout
          label="Error = sum − exact"
          value={hiding ? '?' : fmtSigned(err)}
          note={hiding ? 'Hidden until you check your prediction' : errorWord(err)}
        />
      </Readouts>
    </>
  );
}

export function RiemannSums() {
  const [choice, setChoice] = useState<Choice>(PRESETS[0]);
  const [a, setA] = useState(PRESETS[0].a0);
  const [b, setB] = useState(PRESETS[0].b0);
  const [n, setN] = useState(4);
  const [method, setMethod] = useState<RiemannMethod>('left');
  const [hiding, setHiding] = useState(false);

  const load = (c: Choice, opts?: { n?: number; method?: RiemannMethod }) => {
    setChoice(c);
    setA(c.a0);
    setB(c.b0);
    if (opts?.n) setN(opts.n);
    if (opts?.method) setMethod(opts.method);
  };

  const model = (
    <>
      <Model choice={choice} a={a} b={b} n={n} method={method} hiding={hiding} setA={setA} setB={setB} />
      <ControlRow>
        <Segmented label="Sample point" value={method} options={METHODS} onChange={setMethod} />
        <Slider label="Pieces n" value={n} min={1} max={200} step={1} onChange={setN} format={(v) => `${v}`} highlightKey="n" />
      </ControlRow>
      <FunctionPicker
        presets={PRESETS}
        current={choice}
        onPick={(c) => load(c)}
        onReset={() => {
          load(choice, { n: 4, method: 'left' });
          setHiding(false);
        }}
        onCustom={(r) => load({ id: `custom:${r.expression}`, label: `f(x) = ${r.expression} on [0, 2]`, fn: r.fn, a0: 0, b0: 2 })}
      />
    </>
  );

  return (
    <ModuleLayout
      id="I1"
      model={model}
      keyIdeas={[
        <><strong>A definite integral adds up pieces of size f(x)·Δx.</strong> Each rectangle is height × width. Adding them estimates the total, and letting n → ∞ makes it exact. That limit is the definite integral.</>,
        <><strong>It measures signed area.</strong> Area above the x-axis counts as positive and area below counts as negative. For total area, integrate |f(x)|.</>,
        <><strong>The four sums differ only in where each piece gets its height.</strong> If f is increasing, left sums underestimate and right sums overestimate; if f is decreasing, it's the reverse. If f is concave up, the trapezoid sum overestimates and the midpoint sum underestimates; if f is concave down, it's the reverse.</>,
        <><strong>Units multiply.</strong> If f is in meters per second and x is in seconds, the integral is in meters. The integral of a rate of change is an amount of change.</>,
        <><strong>Pieces don't have to be the same width.</strong> Tables on the AP exam often have uneven gaps; multiply each height by its own width.</>,
      ]}
      onTheExam={[
        <>Table questions: “Approximate ∫ using a right Riemann sum with the subintervals shown.” Write the sum out, each height times its own width, before the number.</>,
        <>Over- or underestimate questions need a reason. Name whether f is increasing or decreasing (for left and right sums) or concave up or down (for trapezoid and midpoint sums).</>,
        <>Turn a limit of a sum back into an integral: in lim Σ (1 + 3i/n)²·(3/n), Δx = 3/n, so the interval has length 3, and xᵢ = 1 + 3i/n starts at 1. It equals ∫ from 1 to 4 of x² dx.</>,
        <>In a word problem, give the units and say what the integral means: “the total number of liters that flowed in from t = 0 to t = 8.”</>,
      ]}
      notice={[
        <>Drag <strong>n</strong> from 4 to 50 and watch the error. It shrinks toward zero: the sum is still an estimate, but you can make it as close as you like.</>,
        <>On x², switch between <strong>Left</strong> and <strong>Right</strong>. One sits under the curve and the other pokes above it, because x² is increasing on [0, 2].</>,
        <>Choose sin x. The pieces below the axis turn purple and count as negative, so the sum measures <em>signed</em> area, not total area.</>,
        <>Drag <strong>a</strong> and <strong>b</strong> along the axis. Every width changes with them, because Δx = (b − a)/n.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>f(x) = x² on [0, 2], trapezoid rule, n = 4. Will the trapezoid sum be bigger or smaller than the exact area?</>}
          options={[
            { id: 'over', label: 'Bigger: it overestimates' },
            { id: 'under', label: 'Smaller: it underestimates' },
            { id: 'exact', label: 'Exactly equal' },
          ]}
          correct="over"
          explanation={
            <>
              x² is concave up, so the curve sags below the straight top of every trapezoid. Each trapezoid holds a sliver of
              extra area, so the sum is too big, for every n.
            </>
          }
          checkHint="Look at the error readout, then drag n. The error shrinks but stays positive."
          onSetup={() => {
            load(PRESETS[0], { n: 4, method: 'trapezoid' });
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={
        <FormulaLink
          tex={TEX}
          terms={TERMS}
          caption={
            <>
              This limit is the definition of the definite integral. The ∫ sign is a stretched S for “sum,” and dx is what
              Δx becomes as the pieces get thin. For a trapezoid, the height is the average of its two sides.
            </>
          }
        />
      }
      misconception={{
        claim: '“A left Riemann sum always underestimates.”',
        disproof: (
          <>
            Choose 1/x on [1, 4] with <strong>Left</strong>. Because 1/x is decreasing, each piece’s left edge is its tallest
            point, so every rectangle pokes above the curve and the error is positive. Whether a left sum runs high or low
            depends on whether f is increasing or decreasing, not on the word “left.”
          </>
        ),
      }}
    />
  );
}
