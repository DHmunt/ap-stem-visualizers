import { useEffect, useRef, useState } from 'react';
import { fmt } from '../math/format';
import { ink, roles } from '../theme';

export interface Leg {
  from: number;
  to: number;
}

interface NumberLineProps {
  range: [number, number];
  start: number;
  position: number;
  /** Each stretch of motion between turnarounds, oldest first. Drawn on its own lane. */
  legs: Leg[];
  label: string;
  litStart?: boolean;
  litPosition?: boolean;
  litDisplacement?: boolean;
  litLegs?: boolean;
}

function niceTicks([a, b]: [number, number], target: number): number[] {
  const raw = (b - a) / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  const step = (unit < 1.5 ? 1 : unit < 3.5 ? 2 : unit < 7.5 ? 5 : 10) * pow;
  const ticks: number[] = [];
  for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) ticks.push(Math.round(v / step) * step);
  return ticks;
}

/**
 * A particle on a number line. Each leg of its trip (between turnarounds) is
 * drawn as an arrow on its own lane, so the total length of the arrows is the
 * distance traveled and the arrow below the line is the displacement.
 */
export function NumberLine({ range, start, position, legs, label, litStart, litPosition, litDisplacement, litLegs }: NumberLineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const pad = 18;
  const lane = 15;
  const lanes = Math.max(1, legs.length);
  const axisY = 22 + lanes * lane + 10;
  const height = axisY + 56;
  const X = (v: number) => pad + ((v - range[0]) / (range[1] - range[0])) * (width - 2 * pad);
  const ticks = niceTicks(range, Math.max(4, Math.floor(width / 70)));
  const vel = roles.velocity.stroke;
  const area = roles.area.stroke;

  return (
    <div ref={ref} style={{ width: '100%' }}>
      <svg width={width} height={height} role="img" aria-label={label} style={{ display: 'block', fontFamily: 'var(--serif)', fontVariantNumeric: 'tabular-nums' }}>
        <defs>
          <marker id="nl-vel" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill={vel} />
          </marker>
          <marker id="nl-area" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill={area} />
          </marker>
        </defs>

        {legs.map((leg, i) => {
          const y = 18 + i * lane;
          const tiny = Math.abs(X(leg.to) - X(leg.from)) < 2;
          return tiny ? null : (
            <line
              key={i}
              x1={X(leg.from)}
              y1={y}
              x2={X(leg.to)}
              y2={y}
              stroke={vel}
              strokeWidth={litLegs ? 4.5 : 2.5}
              markerEnd="url(#nl-vel)"
            />
          );
        })}

        <line x1={pad} y1={axisY} x2={width - pad} y2={axisY} stroke={ink.ink} strokeWidth={1.5} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={X(t)} y1={axisY - 4} x2={X(t)} y2={axisY + 4} stroke={ink.ink} strokeWidth={1} />
            <text x={X(t)} y={axisY + 19} textAnchor="middle" fontSize={14} fill={ink.muted}>
              {fmt(t, 2)}
            </text>
          </g>
        ))}

        <line x1={X(start)} y1={axisY - 12} x2={X(start)} y2={axisY + 12} stroke={ink.ink} strokeWidth={litStart ? 4 : 2} />
        <text x={X(start)} y={axisY - 16} textAnchor="middle" fontSize={13} fill={ink.ink}>
          start
        </text>

        {Math.abs(X(position) - X(start)) > 3 ? (
          <line
            x1={X(start)}
            y1={axisY + 34}
            x2={X(position)}
            y2={axisY + 34}
            stroke={area}
            strokeWidth={litDisplacement ? 5 : 3}
            markerEnd="url(#nl-area)"
          />
        ) : null}
        <text x={(X(start) + X(position)) / 2} y={axisY + 52} textAnchor="middle" fontSize={13} fill={roles.area.text}>
          displacement
        </text>

        <circle cx={X(position)} cy={axisY} r={litPosition ? 10 : 8} fill={ink.ink} stroke={ink.paper} strokeWidth={3} />
      </svg>
    </div>
  );
}
