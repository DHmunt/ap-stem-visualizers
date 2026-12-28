import { MovablePoint, Plot, Polygon, Text } from 'mafs';
import { useMemo, useState, type ReactNode } from 'react';
import { ControlRow, Readout, Readouts, Segmented, Slider } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { Tex } from '../../components/Tex';
import { useFitHeight } from '../../components/useFitHeight';
import { clamp, fmt, integrate, type Fn } from '../../math';
import { ink, roles } from '../../theme';
import styles from '../../components/shared.module.css';

type Dir = 'vertical' | 'horizontal';

interface Slicing {
  lo: number;
  hi: number;
  /** For vertical slices: top and bottom as functions of x. For horizontal: right and left as functions of y. */
  far: Fn;
  near: Fn;
  /** Where the formula for a boundary changes, so the integral must be split. */
  breaks: number[];
  setup: string;
}

interface Region {
  id: string;
  label: string;
  view: { x: [number, number]; y: [number, number] };
  curves: () => ReactNode;
  vertical: Slicing;
  horizontal: Slicing | null;
}

const sqrt = (v: number) => Math.sqrt(Math.max(0, v));

const REGIONS: Region[] = [
  {
    id: 'parab',
    label: 'y = x + 2 and y = x²',
    view: { x: [-2.2, 3], y: [-0.8, 4.8] },
    curves: () => (
      <>
        <Plot.OfX y={(x) => x + 2} color={roles.f.stroke} weight={3} />
        <Plot.OfX y={(x) => x * x} color={roles.g.stroke} weight={3} />
      </>
    ),
    vertical: {
      lo: -1, hi: 2, far: (x) => x + 2, near: (x) => x * x, breaks: [],
      setup: '\\int_{-1}^{2} \\big[(x+2) - x^2\\big]\\,dx',
    },
    horizontal: {
      lo: 0, hi: 4, far: (y) => sqrt(y), near: (y) => (y <= 1 ? -sqrt(y) : y - 2), breaks: [1],
      setup: '\\int_{0}^{1} \\big[\\sqrt{y} - (-\\sqrt{y})\\big]\\,dy + \\int_{1}^{4} \\big[\\sqrt{y} - (y-2)\\big]\\,dy',
    },
  },
  {
    id: 'side',
    label: 'x = y² and y = x − 2',
    view: { x: [-0.8, 4.8], y: [-2.2, 3] },
    curves: () => (
      <>
        <Plot.Parametric t={[-2.2, 2.2]} xy={(t) => [t * t, t]} color={roles.g.stroke} weight={3} />
        <Plot.OfX y={(x) => x - 2} color={roles.f.stroke} weight={3} />
      </>
    ),
    vertical: {
      lo: 0, hi: 4, far: (x) => sqrt(x), near: (x) => (x <= 1 ? -sqrt(x) : x - 2), breaks: [1],
      setup: '\\int_{0}^{1} \\big[\\sqrt{x} - (-\\sqrt{x})\\big]\\,dx + \\int_{1}^{4} \\big[\\sqrt{x} - (x-2)\\big]\\,dx',
    },
    horizontal: {
      lo: -1, hi: 2, far: (y) => y + 2, near: (y) => y * y, breaks: [],
      setup: '\\int_{-1}^{2} \\big[(y+2) - y^2\\big]\\,dy',
    },
  },
  {
    id: 'cross',
    label: 'y = sin x and y = cos x on [0, π]',
    view: { x: [-0.3, 3.5], y: [-1.3, 1.3] },
    curves: () => (
      <>
        <Plot.OfX y={Math.sin} color={roles.f.stroke} weight={3} />
        <Plot.OfX y={Math.cos} color={roles.g.stroke} weight={3} />
      </>
    ),
    vertical: {
      lo: 0, hi: Math.PI, far: (x) => Math.max(Math.sin(x), Math.cos(x)), near: (x) => Math.min(Math.sin(x), Math.cos(x)), breaks: [Math.PI / 4],
      setup: '\\int_{0}^{\\pi/4} (\\cos x - \\sin x)\\,dx + \\int_{\\pi/4}^{\\pi} (\\sin x - \\cos x)\\,dx',
    },
    horizontal: null,
  },
];

const TEX =
  '\\text{Area} = \\htmlClass{term-sum}{\\int_a^b} \\big[\\, \\htmlClass{term-top}{\\text{top}} - \\htmlClass{term-bottom}{\\text{bottom}} \\,\\big]\\, \\htmlClass{term-dx}{dx}';

const TERMS: FormulaTerm[] = [
  { key: 'top', role: 'f', tex: '\\text{top}', text: 'The upper boundary of the slice (or the right one, for horizontal slices).' },
  { key: 'bottom', role: 'g', tex: '\\text{bottom}', text: 'The lower boundary (or the left one). top − bottom is the slice’s length, always positive.' },
  { key: 'dx', tex: 'dx', text: 'The slice’s thickness. Horizontal slices are dy thick, so everything must be written in y.' },
  { key: 'sum', role: 'area', tex: '\\int_a^b', text: 'Add up every slice between the first and last intersection.' },
];

/** Points around the region, from the vertical description: along the top, then back along the bottom. */
function outline(s: Slicing, dir: Dir): [number, number][] {
  const n = 160;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = s.lo + ((s.hi - s.lo) * i) / n;
    pts.push(dir === 'vertical' ? [u, s.far(u)] : [s.far(u), u]);
  }
  for (let i = n; i >= 0; i--) {
    const u = s.lo + ((s.hi - s.lo) * i) / n;
    pts.push(dir === 'vertical' ? [u, s.near(u)] : [s.near(u), u]);
  }
  return pts;
}

export function AreaBetween() {
  const { active } = useHighlight();
  const [pick, setPick] = useState(REGIONS[0].id);
  const [dir, setDir] = useState<Dir>('vertical');
  const [pos, setPos] = useState(0.5);
  const [many, setMany] = useState(false);
  const [hiding, setHiding] = useState(false);
  const height = useFitHeight({ ideal: 400, min: 260, reserve: 360 });

  const region = REGIONS.find((r) => r.id === pick)!;
  const dirUsed: Dir = dir === 'horizontal' && region.horizontal ? 'horizontal' : 'vertical';
  const s = dirUsed === 'horizontal' ? region.horizontal! : region.vertical;
  const at = s.lo + (s.hi - s.lo) * pos;
  const len = s.far(at) - s.near(at);
  const area = useMemo(() => integrate((u) => s.far(u) - s.near(u), s.lo, s.hi, 1e-9), [s]);
  const signedWrong = region.id === 'cross' ? integrate((x) => Math.sin(x) - Math.cos(x), 0, Math.PI) : null;
  const shape = useMemo(() => outline(region.vertical, 'vertical'), [region]);
  const thick = (s.hi - s.lo) / 36;
  const lit = (k: string) => active === k;

  const slice = (u: number, w: number, strong: boolean, key: string) => {
    const a = s.near(u);
    const b = s.far(u);
    const pts: [number, number][] =
      dirUsed === 'vertical'
        ? [[u - w / 2, a], [u + w / 2, a], [u + w / 2, b], [u - w / 2, b]]
        : [[a, u - w / 2], [b, u - w / 2], [b, u + w / 2], [a, u + w / 2]];
    return <Polygon key={key} points={pts} color={roles.area.stroke} fillOpacity={strong ? 0.85 : 0.35} weight={strong ? 2 : 0.8} />;
  };

  const n = 14;
  const manySlices = many
    ? Array.from({ length: n }, (_, i) => s.lo + ((s.hi - s.lo) * (i + 0.5)) / n).map((u, i) => slice(u, (s.hi - s.lo) / n, false, `m${i}`))
    : null;

  const nearEnd: [number, number] = dirUsed === 'vertical' ? [at, s.near(at)] : [s.near(at), at];
  const farEnd: [number, number] = dirUsed === 'vertical' ? [at, s.far(at)] : [s.far(at), at];

  const model = (
    <>
      <ControlRow>
        <Segmented label="Region between" value={pick} options={REGIONS.map((r) => ({ value: r.id, label: r.label }))} onChange={(v) => { setPick(v); setPos(0.5); }} />
      </ControlRow>
      <Graph x={region.view.x} y={region.view.y} height={height} equalScale label={`Region between ${region.label}, sliced ${dirUsed}.`}>
        <Polygon points={shape} color={roles.area.stroke} fillOpacity={lit('sum') ? 0.4 : 0.15} weight={0} />
        {manySlices}
        {region.curves()}
        {slice(at, thick, true, 'rep')}
        {/* Mafs attach is inverted: "s" sits above the point, "n" below. */}
        <Text x={farEnd[0]} y={farEnd[1]} attach={dirUsed === 'vertical' ? 's' : 'e'} attachDistance={10} size={16} color={roles.f.text}>
          {dirUsed === 'vertical' ? 'top' : 'right'}
        </Text>
        <Text x={nearEnd[0]} y={nearEnd[1]} attach={dirUsed === 'vertical' ? 'n' : 'w'} attachDistance={10} size={16} color={roles.g.text}>
          {dirUsed === 'vertical' ? 'bottom' : 'left'}
        </Text>
        <MovablePoint
          point={dirUsed === 'vertical' ? [at, region.view.y[0] + 0.25] : [region.view.x[0] + 0.25, at]}
          color={ink.ink}
          constrain={([px, py]) => {
            const u = clamp(dirUsed === 'vertical' ? px : py, s.lo, s.hi);
            return dirUsed === 'vertical' ? [u, region.view.y[0] + 0.25] : [region.view.x[0] + 0.25, u];
          }}
          onMove={([px, py]) => setPos((clamp(dirUsed === 'vertical' ? px : py, s.lo, s.hi) - s.lo) / (s.hi - s.lo))}
        />
      </Graph>

      <ControlRow>
        <Segmented
          label="Slices"
          value={dirUsed}
          options={[
            { value: 'vertical', label: 'Vertical (dx)' },
            { value: 'horizontal', label: region.horizontal ? 'Horizontal (dy)' : 'Horizontal (not useful here)' },
          ]}
          onChange={(v) => {
            if (v === 'horizontal' && !region.horizontal) return;
            setDir(v);
            setPos(0.5);
          }}
        />
        <label className={styles.check}>
          <input type="checkbox" checked={many} onChange={(e) => setMany(e.target.checked)} />
          Show {n} slices
        </label>
      </ControlRow>
      <ControlRow>
        <Slider label={dirUsed === 'vertical' ? 'Slice at x' : 'Slice at y'} value={at} min={s.lo} max={s.hi} step={(s.hi - s.lo) / 400} onChange={(v) => setPos((v - s.lo) / (s.hi - s.lo))} format={(v) => fmt(v, 2)} />
      </ControlRow>

      <div className={styles.setup}>
        <span className={styles.setupLabel}>Setup</span>
        {hiding ? <span>Hidden until you check your prediction</span> : <Tex tex={s.setup} />}
      </div>
      <Readouts>
        <Readout label={dirUsed === 'vertical' ? 'Slice length: top − bottom' : 'Slice length: right − left'} value={fmt(len)} role="area" highlightKey="top" />
        <Readout label="Integrals needed" value={hiding ? '?' : `${s.breaks.length + 1}`} note={s.breaks.length ? `a boundary changes at ${dirUsed === 'vertical' ? 'x' : 'y'} = ${s.breaks.map((b) => fmt(b, 3)).join(', ')}` : 'one formula all the way across'} />
        <Readout label="Area" value={fmt(area)} role="area" highlightKey="sum" />
        {signedWrong !== null ? <Readout label="∫₀^π (sin x − cos x) dx, without splitting" value={fmt(signedWrong)} note="not the area: the part where cos is on top counted as negative" /> : null}
      </Readouts>
    </>
  );

  return (
    <ModuleLayout
      id="I7"
      model={model}
      keyIdeas={[
        <><strong>Slice the region into thin rectangles and add them up.</strong> With vertical slices, each one is (top − bottom) tall and dx wide, so the area is ∫ (top − bottom) dx. With horizontal slices, it is ∫ (right − left) dy.</>,
        <><strong>The limits come from where the curves meet.</strong> Solve f(x) = g(x) (or use your calculator) to find the first and last slice.</>,
        <><strong>Top minus bottom is always positive.</strong> If the curves cross, the top and bottom trade places, so split the integral at the crossing, or integrate |f(x) − g(x)|.</>,
        <><strong>Pick the slicing that needs the fewest formulas.</strong> If the top or bottom boundary changes partway across, vertical slices need two integrals. Horizontal slices might need only one.</>,
        <><strong>Horizontal slices are written entirely in y.</strong> Solve each boundary for x (x = √y instead of y = x²), and the limits become y-values.</>,
        <><strong>It is the Riemann sum idea again,</strong> and the same slice turns into a disc, washer or square in the volumes module.</>,
      ]}
      notice={[
        <>Drag the <strong>slice</strong> across the first region. With vertical slices the top is always the line and the bottom is always the parabola.</>,
        <>Switch to <strong>horizontal slices</strong> on the same region. Below y = 1 the left edge is the parabola; above it, the line. That’s why it needs two integrals.</>,
        <>Choose x = y² and y = x − 2. It’s the same shape turned on its side, and now horizontal slices are the easy way.</>,
        <>Choose sin x and cos x. Drag the slice past x = π/4 and watch “top” and “bottom” swap.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>The region between y = x + 2 and y = x², sliced horizontally (in y). How many integrals does the setup need?</>}
          options={[
            { id: '1', label: 'One' },
            { id: '2', label: 'Two' },
            { id: '3', label: 'Three' },
          ]}
          correct="2"
          explanation={<>The right edge is always x = √y, but the left edge is x = −√y for 0 ≤ y ≤ 1 and the line x = y − 2 for 1 ≤ y ≤ 4. A boundary that changes formula means a new integral. Vertical slices need only one here.</>}
          checkHint="Drag the slice up past y = 1 and watch the left end switch curves."
          onSetup={() => {
            setPick('parab');
            setDir('horizontal');
            setPos(0.15);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="For horizontal slices, read top as right, bottom as left, and dx as dy." />}
      misconception={{
        claim: '“The area between f and g is ∫ (f − g) dx, even if they cross.”',
        disproof: <>Choose sin x and cos x on [0, π]. ∫₀^π (sin x − cos x) dx = 2, but the actual area is 2√2 ≈ 2.828. Where cos x is on top, sin x − cos x is negative and subtracts. Split at π/4.</>,
      }}
      onTheExam={[
        <>Free-response region questions almost always start with “find the area of R.” Write the integral with its limits, then evaluate it on your calculator.</>,
        <>Store intersection points in your calculator at full precision. Rounding them to 3 decimals too early can throw off the final answer.</>,
        <>“Write, but do not evaluate, an integral in terms of y” means horizontal slices: solve each boundary for x first.</>,
        <>Watch for regions bounded by a horizontal line such as y = 3. The line is a boundary too.</>,
      ]}
    />
  );
}
