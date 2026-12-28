import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Line as MafsLine, Plot, Polygon } from 'mafs';
import { useMemo, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { ControlRow, Readout, Readouts, Segmented, Slider } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { Graph } from '../../components/Graph';
import { useHighlight } from '../../components/highlight';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { Tabs } from '../../components/Tabs';
import { Tex } from '../../components/Tex';
import { fmt, integrate, type Fn } from '../../math';
import { currentMode, ink, roles } from '../../theme';
import styles from '../../components/shared.module.css';

type Mode = 'revolve' | 'cross';

interface Solid {
  id: string;
  label: string;
  top: Fn;
  bottom: Fn;
  a: number;
  b: number;
  /** Axis of revolution y = k (revolve mode). */
  k: number;
  exact: string;
  setup: string;
  view: { x: [number, number]; y: [number, number] };
}

const SOLIDS: Solid[] = [
  { id: 'sqrt', label: 'y = √x, 0 ≤ x ≤ 4, about y = 0', top: (x) => Math.sqrt(Math.max(0, x)), bottom: () => 0, a: 0, b: 4, k: 0,
    exact: '8\\pi', setup: '\\pi\\int_0^4 (\\sqrt{x})^2\\,dx', view: { x: [-0.5, 4.5], y: [-2.3, 2.6] } },
  { id: 'washer', label: 'between y = x and y = x², about y = 0', top: (x) => x, bottom: (x) => x * x, a: 0, b: 1, k: 0,
    exact: '\\tfrac{2\\pi}{15}', setup: '\\pi\\int_0^1 \\big(x^2 - (x^2)^2\\big)\\,dx', view: { x: [-0.2, 1.3], y: [-1.2, 1.3] } },
  { id: 'shift', label: 'between y = x and y = x², about y = −1', top: (x) => x, bottom: (x) => x * x, a: 0, b: 1, k: -1,
    exact: '\\tfrac{7\\pi}{15}', setup: '\\pi\\int_0^1 \\big((x+1)^2 - (x^2+1)^2\\big)\\,dx', view: { x: [-0.2, 1.3], y: [-3.2, 1.3] } },
];

type ShapeId = 'square' | 'semicircle' | 'triangle';

interface Base {
  id: string;
  label: string;
  top: Fn;
  bottom: Fn;
  a: number;
  b: number;
  view: { x: [number, number]; y: [number, number] };
  exact: Record<ShapeId, string>;
}

const BASES: Base[] = [
  { id: 'sqrt', label: 'under y = √x, 0 ≤ x ≤ 4', top: (x) => Math.sqrt(Math.max(0, x)), bottom: () => 0, a: 0, b: 4,
    view: { x: [-0.5, 4.5], y: [-0.6, 2.6] }, exact: { square: '8', semicircle: '\\pi', triangle: '2\\sqrt{3}' } },
  { id: 'disk', label: 'the disk x² + y² ≤ 4', top: (x) => Math.sqrt(Math.max(0, 4 - x * x)), bottom: (x) => -Math.sqrt(Math.max(0, 4 - x * x)), a: -2, b: 2,
    view: { x: [-2.6, 2.6], y: [-2.6, 2.6] }, exact: { square: '\\tfrac{128}{3}', semicircle: '\\tfrac{16\\pi}{3}', triangle: '\\tfrac{32\\sqrt{3}}{3}' } },
];

const SHAPES: { value: ShapeId; label: string; area: (s: number) => number; tex: string; areaText: string }[] = [
  { value: 'square', label: 'Squares', area: (s) => s * s, tex: 's(x)^2', areaText: 's²' },
  { value: 'semicircle', label: 'Semicircles', area: (s) => (Math.PI * s * s) / 8, tex: '\\tfrac{\\pi}{8}\\,s(x)^2', areaText: 'πs²/8' },
  { value: 'triangle', label: 'Equilateral triangles', area: (s) => (Math.sqrt(3) / 4) * s * s, tex: '\\tfrac{\\sqrt{3}}{4}\\,s(x)^2', areaText: '(√3/4)s²' },
];

/* ---------------- 3D pieces ---------------- */

/** The 3D colors, read when a scene draws so they follow the current theme. */
const colors3d = () => ({
  AREA: new THREE.Color(roles.area.stroke),
  SLICE: new THREE.Color(roles.area2.stroke),
  INK: new THREE.Color(ink.ink),
  GLOW: currentMode() === 'dark' ? 0.45 : 0.15,
});

/** Surface swept by radius ρ(x) around the line y = k, from angle 0 to `sweep`. */
function sweptSurface(rho: Fn, a: number, b: number, k: number, sweep: number): THREE.BufferGeometry {
  const nx = 80;
  const nt = 64;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const x = a + ((b - a) * i) / nx;
    const r = rho(x);
    for (let j = 0; j <= nt; j++) {
      const th = (sweep * j) / nt;
      pos.push(x, k + r * Math.cos(th), r * Math.sin(th));
    }
  }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nt; j++) {
      const p = i * (nt + 1) + j;
      const q = p + nt + 1;
      idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The flat region, turned to angle θ around y = k (the face that sweeps out the solid). */
function regionFace(top: Fn, bottom: Fn, a: number, b: number, k: number, th: number): THREE.BufferGeometry {
  const n = 80;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    for (const y of [bottom(x), top(x)]) {
      const r = y - k;
      pos.push(x, k + r * Math.cos(th), r * Math.sin(th));
    }
  }
  for (let i = 0; i < n; i++) {
    const p = 2 * i;
    idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A slab of thickness `dx` whose cross-section is `shape` (drawn in the y-z plane), centered at x. */
function slab(shape: THREE.Shape, x: number, dx: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: dx, bevelEnabled: false, curveSegments: 40 });
  // Shape coords (u, v) → three (z, y); extrusion runs along x.
  g.rotateY(-Math.PI / 2);
  g.translate(x + dx / 2, 0, 0);
  return g;
}

function washerShape(R: number, r: number, k: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, k, Math.max(R, 1e-4), 0, Math.PI * 2, false);
  if (r > 1e-4) {
    const hole = new THREE.Path();
    hole.absarc(0, k, r, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  return s;
}

function crossShape(kind: ShapeId, z0: number, z1: number): THREE.Shape {
  const s = new THREE.Shape();
  const side = z1 - z0;
  if (kind === 'square') {
    s.moveTo(z0, 0);
    s.lineTo(z1, 0);
    s.lineTo(z1, side);
    s.lineTo(z0, side);
  } else if (kind === 'triangle') {
    s.moveTo(z0, 0);
    s.lineTo(z1, 0);
    s.lineTo((z0 + z1) / 2, (Math.sqrt(3) / 2) * side);
  } else {
    s.moveTo(z0, 0);
    s.absarc((z0 + z1) / 2, 0, side / 2, Math.PI, 0, true);
  }
  s.closePath();
  return s;
}

function Axes({ a, b, k, showAxisLine }: { a: number; b: number; k: number; showAxisLine: boolean }) {
  const { INK } = colors3d();
  const pts = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a - 0.6, k, 0), new THREE.Vector3(b + 0.6, k, 0)]);
    return g;
  }, [a, b, k]);
  return showAxisLine ? (
    <lineSegments geometry={pts}>
      <lineBasicMaterial color={INK} />
    </lineSegments>
  ) : null;
}

function RevolveScene({ solid, sweep, xs, sliceDx }: { solid: Solid; sweep: number; xs: number; sliceDx: number }) {
  const { AREA, SLICE, INK, GLOW } = colors3d();
  const { top, bottom, a, b, k } = solid;
  const far = useMemo<Fn>(() => (x) => Math.max(Math.abs(top(x) - k), Math.abs(bottom(x) - k)), [top, bottom, k]);
  const near = useMemo<Fn>(() => (x) => Math.min(Math.abs(top(x) - k), Math.abs(bottom(x) - k)), [top, bottom, k]);
  const outer = useMemo(() => sweptSurface(far, a, b, k, sweep), [far, a, b, k, sweep]);
  const inner = useMemo(() => sweptSurface(near, a, b, k, sweep), [near, a, b, k, sweep]);
  const face0 = useMemo(() => regionFace(top, bottom, a, b, k, 0), [top, bottom, a, b, k]);
  const faceT = useMemo(() => regionFace(top, bottom, a, b, k, sweep), [top, bottom, a, b, k, sweep]);
  const slice = useMemo(() => slab(washerShape(far(xs), near(xs), k), xs, sliceDx), [far, near, xs, k, sliceDx]);
  const hasHole = near((a + b) / 2) > 1e-3;
  return (
    <>
      <mesh geometry={outer}>
        <meshStandardMaterial color={AREA} transparent opacity={0.4} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {hasHole ? (
        <mesh geometry={inner}>
          <meshStandardMaterial color={INK} transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ) : null}
      <mesh geometry={face0}>
        <meshStandardMaterial color={AREA} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={faceT}>
        <meshStandardMaterial color={AREA} side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
      <mesh geometry={slice}>
        <meshStandardMaterial color={SLICE} emissive={SLICE} emissiveIntensity={GLOW} side={THREE.DoubleSide} />
      </mesh>
      <Axes a={a} b={b} k={k} showAxisLine />
    </>
  );
}

function CrossScene({ base, shape, xs, sliceDx, count }: { base: Base; shape: ShapeId; xs: number; sliceDx: number; count: number }) {
  const { AREA, SLICE, GLOW } = colors3d();
  const { top, bottom, a, b } = base;
  const floor = useMemo(() => {
    const s = new THREE.Shape();
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n;
      if (i === 0) s.moveTo(x, bottom(x));
      else s.lineTo(x, bottom(x));
    }
    for (let i = n; i >= 0; i--) {
      const x = a + ((b - a) * i) / n;
      s.lineTo(x, top(x));
    }
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(Math.PI / 2);
    return g;
  }, [top, bottom, a, b]);
  const slabs = useMemo(() => {
    const dx = (b - a) / count;
    return Array.from({ length: count }, (_, i) => {
      const x = a + dx * (i + 0.5);
      return slab(crossShape(shape, bottom(x), top(x)), x, dx * 0.82);
    });
  }, [a, b, count, shape, top, bottom]);
  const pick = useMemo(() => slab(crossShape(shape, bottom(xs), top(xs)), xs, sliceDx), [shape, top, bottom, xs, sliceDx]);
  return (
    <>
      <mesh geometry={floor}>
        <meshStandardMaterial color={AREA} side={THREE.DoubleSide} />
      </mesh>
      {slabs.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={AREA} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      <mesh geometry={pick}>
        <meshStandardMaterial color={SLICE} emissive={SLICE} emissiveIntensity={GLOW} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function View3D({ children, target, size, floorY, label }: { children: ReactNode; target: [number, number, number]; size: number; floorY: number; label: string }) {
  return (
    <div className={styles.view3d} role="img" aria-label={label}>
      <Canvas key={`${target.join(',')}-${size}`} camera={{ position: [target[0] + size * 0.55, target[1] + size * 0.6, target[2] + size * 1.25], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={[ink.plot]} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[5, 8, 6]} intensity={1.2} />
        <directionalLight position={[-6, -3, -4]} intensity={0.4} />
        <gridHelper args={[size * 2.5, 10, ink.muted, ink.rule]} position={[target[0], floorY, 0]} />
        {children}
        <OrbitControls target={target} enablePan={false} />
      </Canvas>
      <p className={styles.hint3d}>Drag to turn the solid. Scroll or pinch to zoom.</p>
    </div>
  );
}

/* ---------------- module ---------------- */

const TEX_REV =
  'V = \\htmlClass{term-sum}{\\int_a^b} \\htmlClass{term-slice}{\\pi\\big(\\htmlClass{term-R}{R(x)}^2 - \\htmlClass{term-r}{r(x)}^2\\big)}\\,\\htmlClass{term-dx}{dx}';
const TEX_CROSS = 'V = \\htmlClass{term-sum}{\\int_a^b} \\htmlClass{term-slice}{A(x)}\\,\\htmlClass{term-dx}{dx}';

const TERMS_REV: FormulaTerm[] = [
  { key: 'R', role: 'f', tex: 'R(x)', text: 'Outer radius: distance from the axis to the far edge of the region.' },
  { key: 'r', role: 'g', tex: 'r(x)', text: 'Inner radius: distance from the axis to the near edge. 0 for a solid disc.' },
  { key: 'slice', role: 'area2', tex: '\\pi(R^2 - r^2)', text: 'Area of one washer face: the big circle minus the hole. The highlighted slice.' },
  { key: 'dx', tex: 'dx', text: 'Each slice’s thickness.' },
  { key: 'sum', role: 'area', tex: '\\int_a^b', text: 'Stack every slice from a to b.' },
];
const TERMS_CROSS: FormulaTerm[] = [
  { key: 'slice', role: 'area2', tex: 'A(x)', text: 'Area of the cross-section at x, from its side length s = top − bottom of the base.' },
  { key: 'dx', tex: 'dx', text: 'Each slab’s thickness.' },
  { key: 'sum', role: 'area', tex: '\\int_a^b', text: 'Stack every slab across the base.' },
];

export function Volumes() {
  const { active } = useHighlight();
  const [mode, setMode] = useState<Mode>('revolve');
  const [solidId, setSolidId] = useState(SOLIDS[0].id);
  const [baseId, setBaseId] = useState(BASES[0].id);
  const [shape, setShape] = useState<ShapeId>('square');
  const [sweepDeg, setSweepDeg] = useState(300);
  const [pos, setPos] = useState(0.6);
  const [count, setCount] = useState(16);
  const [hiding, setHiding] = useState(false);

  const solid = SOLIDS.find((s) => s.id === solidId)!;
  const base = BASES.find((s) => s.id === baseId)!;
  const rev = mode === 'revolve';
  const a = rev ? solid.a : base.a;
  const b = rev ? solid.b : base.b;
  const xs = a + (b - a) * pos;
  const sliceDx = (b - a) / 30;

  // Revolution numbers
  const far: Fn = (x) => Math.max(Math.abs(solid.top(x) - solid.k), Math.abs(solid.bottom(x) - solid.k));
  const near: Fn = (x) => Math.min(Math.abs(solid.top(x) - solid.k), Math.abs(solid.bottom(x) - solid.k));
  const R = far(xs);
  const r = near(xs);
  const revV = useMemo(() => Math.PI * integrate((x) => far(x) ** 2 - near(x) ** 2, solid.a, solid.b), [solid]);
  const wrongV = useMemo(() => Math.PI * integrate((x) => (far(x) - near(x)) ** 2, solid.a, solid.b), [solid]);

  // Cross-section numbers
  const shapeInfo = SHAPES.find((s) => s.value === shape)!;
  const side = base.top(xs) - base.bottom(xs);
  const crossV = useMemo(() => integrate((x) => shapeInfo.area(base.top(x) - base.bottom(x)), base.a, base.b), [base, shapeInfo]);

  const lit = (key: string) => active === key;
  const view = rev ? solid.view : base.view;

  const model = (
    <>
      <Tabs
        label="Kind of solid"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setPos(0.6);
        }}
        tabs={[
          { value: 'revolve', label: 'Discs and washers' },
          { value: 'cross', label: 'Known cross-sections' },
        ]}
      />
      <ControlRow>
        {rev ? (
          <Segmented label="Region" value={solidId} options={SOLIDS.map((s) => ({ value: s.id, label: s.label }))} onChange={setSolidId} />
        ) : (
          <>
            <Segmented label="Base" value={baseId} options={BASES.map((s) => ({ value: s.id, label: s.label }))} onChange={setBaseId} />
            <Segmented label="Cross-sections" value={shape} options={SHAPES.map((s) => ({ value: s.value, label: s.label }))} onChange={setShape} />
          </>
        )}
      </ControlRow>

      <div className={styles.split}>
        <div>
          <div className={styles.panelLabel}>{rev ? 'The flat region and the axis' : 'The base, seen from above'}</div>
          <Graph x={view.x} y={view.y} height={260} equalScale label={rev ? `Region ${solid.label}.` : `Base ${base.label}.`}>
            {(() => {
              const t = rev ? solid : base;
              const pts: [number, number][] = [];
              for (let i = 0; i <= 80; i++) pts.push([t.a + ((t.b - t.a) * i) / 80, t.top(t.a + ((t.b - t.a) * i) / 80)]);
              for (let i = 80; i >= 0; i--) pts.push([t.a + ((t.b - t.a) * i) / 80, t.bottom(t.a + ((t.b - t.a) * i) / 80)]);
              return <Polygon points={pts} color={roles.area.stroke} fillOpacity={0.35} weight={0} />;
            })()}
            <Plot.OfX y={rev ? solid.top : base.top} domain={[a, b]} color={roles.f.stroke} weight={2.5} />
            <Plot.OfX y={rev ? solid.bottom : base.bottom} domain={[a, b]} color={roles.g.stroke} weight={2.5} />
            {rev ? (
              <>
                <MafsLine.Segment point1={[view.x[0], solid.k]} point2={[view.x[1], solid.k]} color={ink.ink} weight={1.5} style="dashed" />
                <MafsLine.Segment point1={[xs, solid.k]} point2={[xs, solid.k + Math.sign(solid.top(xs) - solid.k || 1) * R]} color={roles.f.stroke} weight={lit('R') ? 7 : 4} />
                {r > 1e-3 ? (
                  <MafsLine.Segment point1={[xs + 0.02, solid.k]} point2={[xs + 0.02, solid.k + r]} color={roles.g.stroke} weight={lit('r') ? 7 : 4} />
                ) : null}
              </>
            ) : (
              <MafsLine.Segment point1={[xs, base.bottom(xs)]} point2={[xs, base.top(xs)]} color={roles.area2.stroke} weight={lit('slice') ? 8 : 5} />
            )}
          </Graph>
        </div>
        <div>
          <div className={styles.panelLabel}>The solid, with the slice at x = {fmt(xs, 2)}</div>
          {rev ? (
            <View3D
              target={[(solid.a + solid.b) / 2, solid.k, 0]}
              size={Math.max(solid.b - solid.a, 2 * far(solid.b), 2 * far((solid.a + solid.b) / 2)) * 1.3}
              floorY={solid.k - Math.max(far(solid.b), far((solid.a + solid.b) / 2)) - 0.15}
              label={`Solid made by revolving ${solid.label}.`}
            >
              <RevolveScene solid={solid} sweep={(sweepDeg * Math.PI) / 180} xs={xs} sliceDx={sliceDx} />
            </View3D>
          ) : (
            <View3D
              target={[(base.a + base.b) / 2, 0.8, 0]}
              size={Math.max(base.b - base.a, 3) * 1.4}
              floorY={-0.02}
              label={`Solid with ${shapeInfo.label.toLowerCase()} on ${base.label}.`}
            >
              <CrossScene base={base} shape={shape} xs={xs} sliceDx={sliceDx} count={count} />
            </View3D>
          )}
        </div>
      </div>

      <ControlRow>
        <Slider label="Slice at x" value={xs} min={a} max={b} step={(b - a) / 200} onChange={(v) => setPos((v - a) / (b - a))} format={(v) => fmt(v, 2)} highlightKey="slice" />
        {rev ? (
          <Slider label="Revolve" value={sweepDeg} min={5} max={360} step={5} onChange={setSweepDeg} format={(v) => `${v}°`} />
        ) : (
          <Slider label="Slabs" value={count} min={4} max={40} step={1} onChange={setCount} format={(v) => `${v}`} />
        )}
      </ControlRow>

      <div className={styles.setup}>
        <span className={styles.setupLabel}>Setup</span>
        {hiding ? (
          <span>Hidden until you check your prediction</span>
        ) : rev ? (
          <Tex tex={`${solid.setup} = ${solid.exact}`} />
        ) : (
          <Tex tex={`\\int_{${base.a}}^{${base.b}} ${shapeInfo.tex}\\,dx = ${base.exact[shape]}`} />
        )}
      </div>

      <Readouts>
        {rev ? (
          <>
            <Readout label="R(x), outer radius" value={fmt(R)} role="f" highlightKey="R" />
            <Readout label="r(x), inner radius" value={fmt(r)} role="g" highlightKey="r" />
            <Readout label="Slice area π(R² − r²)" value={fmt(Math.PI * (R * R - r * r))} role="area2" highlightKey="slice" />
            <Readout label="Volume" value={hiding ? '?' : fmt(revV)} role="area" highlightKey="sum" />
            {r > 1e-3 || solid.id !== 'sqrt' ? (
              <Readout label="π∫(R − r)² dx (the wrong setup)" value={hiding ? '?' : fmt(wrongV)} note="not the volume" />
            ) : null}
          </>
        ) : (
          <>
            <Readout label="Side length s = top − bottom" value={fmt(side)} role="area2" />
            <Readout label={`Slice area ${shapeInfo.areaText}`} value={fmt(shapeInfo.area(side))} role="area2" highlightKey="slice" />
            <Readout label="Volume" value={fmt(crossV)} role="area" highlightKey="sum" />
          </>
        )}
      </Readouts>
    </>
  );

  return (
    <ModuleLayout
      id="I8"
      model={model}
      keyIdeas={[
        <><strong>Volume = ∫ (area of a slice) dx.</strong> Cut the solid into thin slices perpendicular to the axis. Each has volume A(x)·dx, and the integral stacks them up.</>,
        <><strong>Disc method.</strong> Revolve the region under y = f(x) around the x-axis and every slice is a disc of radius R = f(x), so V = π∫ R(x)² dx.</>,
        <><strong>Washer method.</strong> If the region doesn’t touch the axis, each slice is a disc with a hole: V = π∫ (R² − r²) dx, with R to the far curve and r to the near one. It is not π∫ (R − r)² dx.</>,
        <><strong>Radii are distances to the axis.</strong> For the axis y = k, R = |far curve − k| and r = |near curve − k|. Revolving around y = −1 adds 1 to each radius; around a line above the region, subtract from k.</>,
        <><strong>Known cross-sections use the base’s width as the side.</strong> With s = top − bottom: squares have area s², semicircles (diameter s) πs²/8, equilateral triangles (√3/4)s².</>,
        <><strong>Revolving around a vertical axis?</strong> Slice horizontally and write everything in y. The shell method isn’t on the AP exam.</>,
      ]}
      notice={[
        <>Drag <strong>Revolve</strong> from 5° to 360°. The flat region sweeps around the axis and carves out the solid.</>,
        <>Choose the region between y = x and y = x². Every slice has a hole: the yellow washer. Compare the volume with the “wrong setup” readout.</>,
        <>Switch the axis to y = −1. The region is the same, but both radii grow by 1, so the hole and the volume get bigger.</>,
        <>On the cross-sections tab, raise <strong>Slabs</strong>. The stack of slabs approaches the smooth solid, just like rectangles approach the area.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>The region between y = x and y = x², 0 ≤ x ≤ 1, revolved around the x-axis. Which integral gives the volume?</>}
          options={[
            { id: 'a', label: 'π∫₀¹ (x − x²)² dx' },
            { id: 'b', label: 'π∫₀¹ (x² − x⁴) dx' },
            { id: 'c', label: 'π∫₀¹ (x − x²) dx' },
          ]}
          correct="b"
          explanation={<>Each slice is a washer: a disc of radius R = x with a hole of radius r = x². Its area is πR² − πr² = π(x² − x⁴). Squaring the difference, (x − x²)², gives a smaller and wrong number, 0.105 instead of 2π/15 ≈ 0.419.</>}
          checkHint="Compare the Volume readout with the wrong-setup readout."
          onSetup={() => {
            setMode('revolve');
            setSolidId('washer');
            setHiding(true);
          }}
          onReveal={() => setHiding(false)}
        />
      }
      math={<FormulaLink tex={rev ? TEX_REV : TEX_CROSS} terms={rev ? TERMS_REV : TERMS_CROSS} caption={rev ? 'With no hole, r = 0 and this is the disc method.' : 'Find A(x) from the side length s(x) = top − bottom, then integrate.'} />}
      misconception={{
        claim: '“For a washer, V = π∫ (R − r)² dx.”',
        disproof: <>Choose the region between y = x and y = x². The washer’s face is a big circle minus a small one: πR² − πr². π(R − r)² is the area of a circle whose radius is the washer’s thickness, a much smaller number, as the readouts show.</>,
      }}
      onTheExam={[
        <>Free-response region problems usually include a volume. Expect revolving around a line like y = 2 or y = −1, not only the x-axis.</>,
        <>For an axis above the region, the far curve is the bottom one: R = k − bottom and r = k − top.</>,
        <>“Cross-sections perpendicular to the x-axis are squares” means the side is the vertical width of the base: s = top − bottom.</>,
        <>Keep the π (or ∫ of the area formula) in your setup. One point is for a correct integrand and one is for the limits.</>,
      ]}
    />
  );
}
