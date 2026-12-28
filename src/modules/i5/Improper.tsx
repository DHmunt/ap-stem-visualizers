import { Line, Plot, Point, Polygon, Text } from 'mafs';
import { useMemo, useState } from 'react';
import { ControlRow, Readout, Readouts, Slider } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { Tabs } from '../../components/Tabs';
import { useFitHeight } from '../../components/useFitHeight';
import { fmt, pIntegral, pIntegralFromZero, pIntegralToInfinity, signedRegions, type Fn } from '../../math';
import { ink, roles } from '../../theme';
import styles from '../../components/shared.module.css';

type Mode = 'infinite' | 'asymptote';

const TEX_INF =
  '\\htmlClass{term-imp}{\\int_1^{\\infty} \\frac{dx}{x^p}} = \\htmlClass{term-lim}{\\lim_{b\\to\\infty}} \\htmlClass{term-part}{\\int_1^{b} \\frac{dx}{x^p}}';
const TEX_ASY =
  '\\htmlClass{term-imp}{\\int_0^{1} \\frac{dx}{x^p}} = \\htmlClass{term-lim}{\\lim_{a\\to 0^+}} \\htmlClass{term-part}{\\int_a^{1} \\frac{dx}{x^p}}';

const TERMS: FormulaTerm[] = [
  { key: 'imp', role: 'area', tex: '\\int^{\\infty}', text: 'The improper integral: the area of a region that never ends.' },
  { key: 'part', role: 'area', tex: '\\int_1^b', text: 'An ordinary integral over a finite piece: the shaded area and the point on the lower graph.' },
  { key: 'lim', tex: '\\lim', text: 'Push the endpoint as far as it goes. If the partial areas level off at a number, the integral converges to it.' },
];

function fmtBig(x: number): string {
  return x === Infinity ? 'diverges' : fmt(x);
}

export function Improper() {
  const { active } = useHighlight();
  const [mode, setMode] = useState<Mode>('infinite');
  const [p, setP] = useState(2);
  const [b, setB] = useState(4);
  const [aExp, setAExp] = useState(-0.5);
  const [hiding, setHiding] = useState(false);
  const height = useFitHeight({ ideal: 220, min: 160, reserve: 520, count: 2 });

  const f = useMemo<Fn>(() => (x) => (x > 0 ? x ** -p : NaN), [p]);
  const a = 10 ** aExp;
  const lit = (k: string) => active === k;

  const inf = mode === 'infinite';
  const lo = inf ? 1 : a;
  const hi = inf ? b : 1;
  const partial = pIntegral(p, lo, hi);
  const limit = inf ? pIntegralToInfinity(p) : pIntegralFromZero(p);
  const topX: [number, number] = inf ? [0, 12] : [0, 1.6];
  const topY: [number, number] = inf ? [-0.15, 2] : [-0.6, 10];
  const capped = useMemo<Fn>(() => (x) => {
    const y = f(x);
    return y > topY[1] * 1.5 ? NaN : y;
  }, [f, topY]);
  const shadeHi = Math.min(hi, topX[1]);
  const region = useMemo(() => signedRegions((x) => Math.min(f(x), topY[1] * 1.2), lo, shadeHi, 300), [f, lo, shadeHi, topY]);

  // Lower graph: partial integral as the moving endpoint changes.
  const I = useMemo<Fn>(() => (s) => (inf ? pIntegral(p, 1, s) : pIntegral(p, s, 1)), [inf, p]);
  const bottomX: [number, number] = inf ? [1, 50] : [0, 1];
  const bottomTop = Number.isFinite(limit) ? Math.max(limit * 1.25, 1) : inf ? Math.max(I(50) * 1.15, 1) : Math.max(I(0.01) * 1.15, 1);
  const bottomY: [number, number] = [-bottomTop * 0.08, Math.min(bottomTop, 25)];
  const far = inf ? [1e3, 1e6, 1e12] : [1e-3, 1e-6, 1e-12];
  const farValues = far.map((e) => (inf ? pIntegral(p, 1, e) : pIntegral(p, e, 1)));

  const model = (
    <>
      <Tabs
        label="Kind of improper integral"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setP(m === 'infinite' ? 2 : 0.5);
        }}
        tabs={[
          { value: 'infinite', label: 'Infinite interval: ∫₁^∞' },
          { value: 'asymptote', label: 'Vertical asymptote: ∫₀¹' },
        ]}
      />
      <div className={styles.panelLabel}>
        <span style={{ color: roles.f.text }}>f(x) = 1/xᵖ</span> with the area from {inf ? `1 to b = ${fmt(b, 2)}` : `a = ${fmt(a, 4)} to 1`} shaded
      </div>
      <Graph x={topX} y={topY} height={height} label={`Graph of 1 over x to the ${fmt(p, 2)}, shaded from ${fmt(lo, 3)} to ${fmt(hi, 3)}.`}>
        {region.adds.map((pts, i) => (
          <Polygon key={i} points={pts} color={roles.area.stroke} fillOpacity={lit('part') || lit('imp') ? 0.6 : 0.35} weight={0} />
        ))}
        <Plot.OfX y={capped} domain={[topX[0] + 1e-3, topX[1]]} color={roles.f.stroke} weight={3} />
        {inf && b > topX[1] ? (
          <Text x={topX[1]} y={topY[1] * 0.25} attach="w" size={15} color={roles.area.text}>
            {`shading runs on to b = ${fmt(b, 1)}`}
          </Text>
        ) : null}
        {!inf ? <Line.Segment point1={[0, topY[0]]} point2={[0, topY[1]]} color={ink.muted} weight={1} style="dashed" /> : null}
      </Graph>

      <div className={styles.panelLabel}>
        The <span style={{ color: roles.area.text }}>partial integral</span> as {inf ? 'b moves right' : 'a moves toward 0'}
        {Number.isFinite(limit) ? ', leveling off at the dashed line' : ', with no level to settle at'}
      </div>
      {hiding ? (
        <div className={styles.hidden} style={{ height }}>Make your prediction first.</div>
      ) : (
        <Graph x={bottomX} y={bottomY} height={height} xName={inf ? 'b' : 'a'} yName="∫" label="Graph of the partial integral.">
          <Plot.OfX y={I} domain={inf ? [1, 50] : [0.002, 1]} color={roles.area.stroke} weight={3} />
          {Number.isFinite(limit) ? (
            <Line.Segment point1={[bottomX[0], limit]} point2={[bottomX[1], limit]} color={ink.ink} weight={lit('lim') ? 3 : 1.5} style="dashed" />
          ) : null}
          {inf ? <Point x={Math.min(b, 50)} y={I(Math.min(b, 50))} color={roles.area.stroke} /> : <Point x={a} y={I(a)} color={roles.area.stroke} />}
        </Graph>
      )}

      <ControlRow>
        <Slider label="Power p" value={p} min={0.3} max={2.5} step={0.05} onChange={setP} format={(v) => fmt(v, 2)} />
        {inf ? (
          <Slider label="Endpoint b" value={b} min={1} max={50} step={0.25} onChange={setB} format={(v) => fmt(v, 2)} highlightKey="lim" />
        ) : (
          <Slider label="Endpoint a" value={-aExp} min={0} max={3} step={0.02} onChange={(v) => setAExp(-v)} format={() => fmt(a, 4)} highlightKey="lim" />
        )}
      </ControlRow>

      <Readouts>
        <Readout label={inf ? '∫₁ᵇ 1/xᵖ dx' : '∫ₐ¹ 1/xᵖ dx'} value={fmt(partial)} role="area" highlightKey="part" />
        {far.map((e, i) => (
          <Readout
            key={e}
            label={inf ? `at b = 10^${Math.round(Math.log10(e))}` : `at a = 10^${Math.round(Math.log10(e))}`}
            value={hiding ? '?' : fmt(farValues[i])}
            role="area"
          />
        ))}
        <Readout
          label="The improper integral"
          value={hiding ? '?' : fmtBig(limit)}
          role="area"
          highlightKey="imp"
          note={hiding ? 'Hidden until you check your prediction' : Number.isFinite(limit) ? (inf ? '= 1/(p − 1)' : '= 1/(1 − p)') : 'the partial areas grow without bound'}
        />
      </Readouts>
    </>
  );

  return (
    <ModuleLayout
      id="I6"
      model={model}
      keyIdeas={[
        <><strong>An improper integral is a limit of ordinary integrals.</strong> ∫ₐ^∞ f(x) dx means lim as b → ∞ of ∫ₐᵇ f(x) dx. If f blows up at an endpoint, the limit approaches that endpoint instead: ∫₀¹ f = lim as a → 0⁺ of ∫ₐ¹ f.</>,
        <><strong>Converge or diverge.</strong> If the limit is a finite number, the integral converges to it. If the partial areas grow without bound (or never settle), it diverges.</>,
        <><strong>An endless region can have finite area</strong> if the function shrinks fast enough. 1/x² does; 1/x doesn’t.</>,
        <><strong>p-integrals are the benchmark.</strong> ∫₁^∞ 1/xᵖ dx converges, to 1/(p − 1), exactly when p &gt; 1. ∫₀¹ 1/xᵖ dx converges, to 1/(1 − p), exactly when p &lt; 1. At p = 1 both diverge: ln b grows forever, just slowly.</>,
        <><strong>f(x) → 0 is not enough.</strong> The function has to shrink to 0 fast enough for the total area to stay finite.</>,
        <><strong>Look for asymptotes inside the interval.</strong> ∫ from −1 to 1 of 1/x² dx has one at x = 0. Split there: it diverges. Plugging into the antiderivative blindly gives −2, which can’t be right for a positive function.</>,
      ]}
      notice={[
        <>Set <strong>p = 2</strong> and drag b to 50. The partial area creeps up toward 1 and never passes the dashed line.</>,
        <>Set <strong>p = 1</strong>. The lower curve looks like it might be leveling off, but check the readouts at b = 10³, 10⁶ and 10¹²: they keep climbing.</>,
        <>Slide p across 1 and watch the improper integral switch between a number and “diverges.”</>,
        <>Switch to the asymptote tab. Now the rule flips: the area near 0 is finite only when p &lt; 1.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>1/x → 0 as x → ∞. Does ∫₁^∞ (1/x) dx converge?</>}
          options={[
            { id: 'one', label: 'Yes, to 1' },
            { id: 'finite', label: 'Yes, to some other finite number' },
            { id: 'div', label: 'No, it diverges' },
          ]}
          correct="div"
          explanation={<>∫₁ᵇ 1/x dx = ln b, and ln b grows without bound. It grows slowly (ln 10¹² is only about 27.6), but it never levels off. 1/x shrinks to 0 too slowly.</>}
          checkHint="Look at the readouts for b = 10³, 10⁶ and 10¹², then compare with p = 1.1."
          onSetup={() => {
            setMode('infinite');
            setP(1);
            setB(4);
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={inf ? TEX_INF : TEX_ASY} terms={TERMS} caption={inf ? 'For p ≠ 1: ∫₁ᵇ x⁻ᵖ dx = (b^(1−p) − 1)/(1 − p). When p > 1, b^(1−p) → 0 and the answer is 1/(p − 1).' : 'For p ≠ 1: ∫ₐ¹ x⁻ᵖ dx = (1 − a^(1−p))/(1 − p). When p < 1, a^(1−p) → 0 and the answer is 1/(1 − p).'} />}
      misconception={{
        claim: '“If f(x) goes to 0 as x → ∞, the area under it is finite.”',
        disproof: <>Set p = 1. 1/x goes to 0, but the readouts keep climbing without bound: ln(10¹²) ≈ 27.6, ln(10²⁴) ≈ 55.3, and so on. Compare p = 1.1, where everything settles near 10.</>,
      }}
      onTheExam={[
        <>Write the limit. “lim as b → ∞ of ∫₁ᵇ …” is required on free response. Plugging ∞ in like a number loses the point.</>,
        <>Typical BC questions pair an improper integral with another skill: ∫₀^∞ x e⁻ˣ dx by parts, or ∫ from 1 to ∞ of a partial-fractions integrand.</>,
        <>“Converges or diverges” questions want a reason: show the limit, or cite the p-integral result.</>,
        <>This sets up the integral test for series: ∑ 1/nᵖ behaves just like ∫₁^∞ 1/xᵖ dx.</>,
      ]}
    />
  );
}
