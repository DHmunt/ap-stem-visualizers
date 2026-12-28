import { Coordinates, Mafs, Text } from 'mafs';
import type { ReactNode } from 'react';
import { ink } from '../theme';
import { useSettings } from '../settings';
import styles from './Graph.module.css';

interface GraphProps {
  x: [number, number];
  y: [number, number];
  height: number;
  /** Accessible description of what the graph shows right now. */
  label: string;
  /** Axis variable names, drawn at the ends of the axes. */
  xName?: string;
  yName?: string;
  xStep?: number;
  yStep?: number;
  /** Keep one unit the same length on both axes (circles look round). */
  equalScale?: boolean;
  children?: ReactNode;
}

function niceStep(span: number, count: number): number {
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  const nice = unit < 1.5 ? 1 : unit < 3.5 ? 2 : unit < 7.5 ? 5 : 10;
  return nice * pow;
}

const label = (n: number) => {
  const r = Math.round(n * 1000) / 1000;
  return r < 0 ? `−${Math.abs(r)}` : `${r}`;
};

/** Tick labels, leaving out the ones that would be clipped at the edges or crowd the axis names. */
const edgeSafe = (range: [number, number], low: number, high: number) => (n: number) => {
  const span = range[1] - range[0];
  if (n < range[0] + span * low || n > range[1] - span * high) return '';
  return label(n);
};

/**
 * A Mafs graph with the app's defaults: no pan or zoom (so dragging always
 * moves a point), stretched to fill its box so stacked graphs share an x-axis.
 */
export function Graph({ x, y, height, label: aria, xName = 'x', yName = 'y', xStep, yStep, equalScale, children }: GraphProps) {
  const sx = xStep ?? niceStep(x[1] - x[0], equalScale ? 7 : 9);
  const sy = yStep ?? (equalScale ? sx : niceStep(y[1] - y[0], Math.max(3, Math.round(height / 55))));
  const { settings } = useSettings();
  return (
    <div className={styles.graph} role="img" aria-label={aria}>
      <Mafs height={height} pan={false} zoom={false} viewBox={{ x, y, padding: 0 }} preserveAspectRatio={equalScale ? 'contain' : false}>
        <Coordinates.Cartesian
          xAxis={{ lines: settings.grid ? sx : false, labels: edgeSafe(x, 0.03, 0.06) }}
          yAxis={{ lines: settings.grid ? sy : false, labels: edgeSafe(y, 0.06, 0.12) }}
          subdivisions={false}
        />
        {/* Mafs's attach names the side of the text that touches the point: "sw" sits above-left. */}
        <Text x={x[1]} y={0} attach="sw" attachDistance={6} size={16} color={ink.muted}>
          {xName}
        </Text>
        <Text x={0} y={y[1]} attach="ne" attachDistance={8} size={16} color={ink.muted}>
          {yName}
        </Text>
        {children}
      </Mafs>
    </div>
  );
}
