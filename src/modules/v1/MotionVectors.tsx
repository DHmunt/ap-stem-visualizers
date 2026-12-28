import { Plot, Point, Text, Vector } from 'mafs';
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
import { acceleration, curveBounds, dot, fmt, magnitude, splitAlong, velocity, type Vec2 } from '../../math';
import { ink, roles } from '../../theme';
import { BALL, CIRCLE, ELLIPSE, LOOP, type CurveChoice } from '../curves';
import styles from '../../components/shared.module.css';

const PRESETS: CurveChoice[] = [ELLIPSE, CIRCLE, BALL, LOOP];

const TEX =
  '\\htmlClass{term-r}{\\vec r(t)} = \\langle x(t),\\, y(t)\\rangle,\\quad ' +
  '\\htmlClass{term-v}{\\vec v(t) = \\vec r\\,\'(t)},\\quad ' +
  '\\htmlClass{term-a}{\\vec a(t) = \\vec v\\,\'(t)},\\quad ' +
  '\\htmlClass{term-speed}{\\lvert \\vec v \\rvert = \\sqrt{x\'(t)^2 + y\'(t)^2}}';

const TERMS: FormulaTerm[] = [
  { key: 'r', role: 'position', tex: '\\vec r(t)', text: 'Position vector: from the origin to the particle.' },
  { key: 'v', role: 'velocity', tex: '\\vec v(t)', text: 'Velocity: drawn at the particle, pointing along the path in the direction of motion.' },
  { key: 'a', role: 'accel', tex: '\\vec a(t)', text: 'Acceleration: how the velocity is changing. Its part along v changes the speed; its part across v turns the path.' },
  { key: 'speed', role: 'velocity', tex: '\\lvert\\vec v\\rvert', text: 'Speed: the length of the velocity vector. A number, not a vector.' },
];

const deg = (rad: number) => (rad * 180) / Math.PI;

export function MotionVectors() {
  const { active } = useHighlight();
  const [choice, setChoice] = useState<CurveChoice>(PRESETS[0]);
  const [show, setShow] = useState({ r: true, v: true, a: true, split: false });
  const [scale, setScale] = useState(0.5);
  const [hiding, setHiding] = useState(false);
  const { t, setT, scrub, playing, setPlaying, toggle, speed: pace, setSpeed } = useTimeline(choice.t0, choice.t1, 0.6, 10);
  const height = useFitHeight({ ideal: 420, min: 280, reserve: 400 });

  const { r, t0, t1 } = choice;
  const view = useMemo(() => {
    const b = curveBounds(r, t0, t1, 0.35);
    return { x: [Math.min(b.x[0], -0.3), Math.max(b.x[1], 0.3)] as [number, number], y: [Math.min(b.y[0], -0.3), Math.max(b.y[1], 0.3)] as [number, number] };
  }, [r, t0, t1]);
  const p = r(t) as Vec2;
  const v = velocity(r, t);
  const a = acceleration(r, t);
  const sp = magnitude(v);
  const am = magnitude(a);
  const { along, across } = splitAlong(a, v);
  const vdota = dot(v, a);
  const angle = sp > 1e-9 && am > 1e-9 ? deg(Math.acos(Math.max(-1, Math.min(1, vdota / (sp * am))))) : NaN;
  const dSpeed = sp > 1e-9 ? vdota / sp : NaN;
  const status =
    sp < 1e-6 ? 'at rest' : Math.abs(dSpeed) < 1e-6 ? 'constant speed right now' : dSpeed > 0 ? 'speeding up' : 'slowing down';
  const tipOf = (w: Vec2): Vec2 => [p[0] + w[0] * scale, p[1] + w[1] * scale];
  const lit = (k: string) => active === k;

  const load = (c: CurveChoice, start?: number) => {
    setChoice(c);
    setPlaying(false);
    setT(start ?? c.t0 + (c.t1 - c.t0) * 0.15);
  };

  const box = (key: keyof typeof show, label: string, color: string) => (
    <label className={styles.check}>
      <input type="checkbox" checked={show[key]} onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))} />
      <span style={{ color }}>{label}</span>
    </label>
  );

  const model = (
    <>
      <Graph x={view.x} y={view.y} height={height} equalScale label={`Particle on ${choice.label} at t = ${fmt(t, 2)}, ${status}.`}>
        <Plot.Parametric t={[t0, t1]} xy={r} color={ink.trace} weight={2.5} />
        <Plot.Parametric t={[t0, Math.max(t, t0 + 1e-6)]} xy={r} color={ink.muted} weight={2.5} />
        {show.r ? <Vector tail={[0, 0]} tip={p} color={roles.position.stroke} weight={lit('r') ? 4 : 2} style="dashed" /> : null}
        {show.a && show.split ? (
          <>
            {magnitude(along) * scale > 1e-4 ? <Vector tail={p} tip={tipOf(along)} color={roles.accel.stroke} weight={3} style="dashed" /> : null}
            {magnitude(across) * scale > 1e-4 ? <Vector tail={p} tip={tipOf(across)} color={roles.accel.stroke} weight={3} style="dashed" /> : null}
          </>
        ) : null}
        {show.a && am * scale > 1e-4 && !hiding ? <Vector tail={p} tip={tipOf(a)} color={roles.accel.stroke} weight={lit('a') ? 6 : 4} /> : null}
        {show.v && sp * scale > 1e-4 ? <Vector tail={p} tip={tipOf(v)} color={roles.velocity.stroke} weight={lit('v') || lit('speed') ? 6 : 4} /> : null}
        <Point x={p[0]} y={p[1]} color={ink.ink} />
        {show.v && sp * scale > 1e-4 ? (
          <Text x={tipOf(v)[0]} y={tipOf(v)[1]} attach="e" attachDistance={8} size={16} color={roles.velocity.text}>v</Text>
        ) : null}
        {show.a && am * scale > 1e-4 && !hiding ? (
          <Text x={tipOf(a)[0]} y={tipOf(a)[1]} attach="e" attachDistance={8} size={16} color={roles.accel.text}>a</Text>
        ) : null}
      </Graph>

      <Readouts>
        <Readout label="Position r(t)" value={`⟨${fmt(p[0], 3)}, ${fmt(p[1], 3)}⟩`} role="position" highlightKey="r" />
        <Readout label="Velocity v(t)" value={`⟨${fmt(v[0], 3)}, ${fmt(v[1], 3)}⟩`} role="velocity" highlightKey="v" />
        <Readout label="Speed |v(t)|" value={fmt(sp)} role="velocity" highlightKey="speed" />
        <Readout label="Acceleration a(t)" value={hiding ? '?' : `⟨${fmt(a[0], 3)}, ${fmt(a[1], 3)}⟩`} role="accel" highlightKey="a" note={hiding ? 'Hidden until you check your prediction' : undefined} />
        <Readout label="Angle between v and a" value={hiding ? '?' : Number.isFinite(angle) ? `${fmt(angle, 1)}°` : 'undefined'} note={hiding ? undefined : status} />
        <Readout label="d/dt (speed) = (v · a) ÷ |v|" value={hiding ? '?' : fmt(dSpeed)} />
      </Readouts>

      <ControlRow>
        <PlayPause playing={playing} onToggle={toggle} speed={pace} onSpeed={setSpeed} />
        <Slider label="Time t" value={t} min={t0} max={t1} step={(t1 - t0) / 500} onChange={scrub} format={(val) => fmt(val, 2)} />
      </ControlRow>
      <ControlRow>
        {box('r', 'Position', roles.position.text)}
        {box('v', 'Velocity', roles.velocity.text)}
        {box('a', 'Acceleration', roles.accel.text)}
        {box('split', 'Split a along and across v', roles.accel.text)}
        <Slider label="Arrow scale" value={scale} min={0.1} max={1.5} step={0.05} onChange={setScale} format={(val) => `${fmt(val, 2)}×`} />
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
        label="Path"
      />
    </>
  );

  return (
    <ModuleLayout
      id="V1"
      model={model}
      keyIdeas={[
        <><strong>r(t) = ⟨x(t), y(t)⟩ is the position vector</strong>, the arrow from the origin to the particle. It’s a parametric curve written as one object.</>,
        <><strong>Velocity v(t) = r′(t) = ⟨x′(t), y′(t)⟩.</strong> Draw it starting at the particle. It always points along the path, in the direction of motion.</>,
        <><strong>Speed is the length of the velocity: |v(t)| = √(x′(t)² + y′(t)²).</strong> Velocity is a vector; speed is a number.</>,
        <><strong>Acceleration a(t) = v′(t) = ⟨x″(t), y″(t)⟩</strong> describes how the velocity changes. The part of a along v changes the speed; the part across v bends the path. On a curve, a points toward the inside of the bend.</>,
        <><strong>Speeding up or slowing down depends on the angle between v and a.</strong> Less than 90° (v · a &gt; 0): speeding up. More than 90°: slowing down. Exactly 90°: constant speed, even though the direction changes.</>,
        <><strong>At rest means v = ⟨0, 0⟩</strong>: both components are zero at the same time.</>,
      ]}
      notice={[
        <>On the ellipse, press <strong>Play</strong>. The particle slows on the long ends and speeds up on the flat sides. Watch the angle between v and a cross 90° at those changes.</>,
        <>Choose the circle. The speed never changes, yet a isn’t zero: it points straight at the center, at exactly 90° to v.</>,
        <>Choose the thrown ball. a = ⟨0, −2⟩ never changes. On the way up the angle is over 90° (slowing); on the way down it’s under 90° (speeding up).</>,
        <>Turn on <strong>Split a</strong>. The dashed part along v is what changes the speed; the part across v only turns the path.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>A particle goes around the circle ⟨cos t, sin t⟩ at constant speed. Which way does its acceleration vector point?</>}
          options={[
            { id: 'along', label: 'Along the path, the same way as the velocity' },
            { id: 'center', label: 'Toward the center of the circle' },
            { id: 'zero', label: 'Nowhere: the speed is constant, so a = 0' },
          ]}
          correct="center"
          explanation={<>a(t) = ⟨−cos t, −sin t⟩ = −r(t), which points from the particle back to the origin. The speed stays the same because a is always perpendicular to v, but the direction of v keeps turning, and that takes acceleration.</>}
          checkHint="Press Play and watch the blue arrow, and the angle readout stuck at 90°."
          onSetup={() => {
            load(CIRCLE, 0.6);
            setShow({ r: false, v: true, a: true, split: false });
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="Each derivative is taken one component at a time." />}
      misconception={{
        claim: '“If the speed is constant, the acceleration is zero.”',
        disproof: <>Choose the circle. The speed readout never moves off 1, but the acceleration has length 1 and points at the center. Acceleration changes the velocity vector, and turning is a change.</>,
      }}
      onTheExam={[
        <>“Find the speed of the particle at t = 2”: √(x′(2)² + y′(2)²). Write the expression before the number.</>,
        <>“Is the speed increasing or decreasing at t = 2?” Find d/dt of the speed (the calculator can do this), or check the sign of v · a = x′x″ + y′y″, and say which.</>,
        <>“Find the acceleration vector at t = 1” means ⟨x″(1), y″(1)⟩ in angle-bracket form.</>,
        <>“Moving to the left” is about x′(t) alone; “moving upward” is about y′(t) alone. The slope of the path is y′ ÷ x′.</>,
      ]}
    />
  );
}
