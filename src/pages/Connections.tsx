import { getModule } from '../modules/registry';
import { ink, roles } from '../theme';
import { topicNumber } from '../components/ModuleLayout';
import styles from './Home.module.css';

interface Station {
  id: string;
  short: string;
  x: number;
  lane: number;
}

const LANE_Y = [78, 204, 322];

const STATIONS: Station[] = [
  { id: 'I1', short: 'Riemann sums', x: 150, lane: 0 },
  { id: 'I2', short: 'FTC', x: 280, lane: 0 },
  { id: 'I3', short: 'Motion on a line', x: 410, lane: 0 },
  { id: 'I4', short: 'u-substitution', x: 540, lane: 0 },
  { id: 'I5', short: 'Parts, fractions', x: 670, lane: 0 },
  { id: 'I6', short: 'Improper', x: 800, lane: 0 },
  { id: 'I7', short: 'Area between', x: 930, lane: 0 },
  { id: 'I8', short: 'Volumes', x: 1050, lane: 0 },
  { id: 'P1', short: 'Parametric curves', x: 540, lane: 1 },
  { id: 'P2', short: 'dy/dx and d²y/dx²', x: 700, lane: 1 },
  { id: 'P3', short: 'Arc length', x: 860, lane: 1 },
  { id: 'V1', short: 'Motion vectors', x: 760, lane: 2 },
  { id: 'V2', short: 'Back to position', x: 960, lane: 2 },
];

const LINKS: [string, string][] = [
  ['I1', 'P3'],
  ['I3', 'V2'],
  ['P2', 'V1'],
  ['P3', 'V2'],
];

const at = (id: string) => {
  const s = STATIONS.find((q) => q.id === id)!;
  return { x: s.x, y: LANE_Y[s.lane] };
};

/** The course map: three tracks, their numbered topics, and the places where one track feeds another. */
export function Connections() {
  // Read at render time so the map redraws in the current theme.
  const lanes = [
    { title: 'Integration', color: roles.area.stroke },
    { title: 'Parametric', color: roles.f.stroke },
    { title: 'Vectors', color: roles.velocity.stroke },
  ];
  return (
    <figure className={styles.connections}>
      <svg viewBox="0 30 1100 330" role="img" aria-labelledby="conn-cap">
        {LINKS.map(([a, b]) => {
          const p = at(a);
          const q = at(b);
          // Leave from below the station's label and arrive just above the next station's number.
          const y0 = p.y + 40;
          const y1 = q.y - 34;
          const my = (y0 + y1) / 2;
          return (
            <path
              key={`${a}-${b}`}
              d={`M${p.x},${y0} C${p.x},${my} ${q.x},${my} ${q.x},${y1}`}
              fill="none"
              stroke={ink.muted}
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
          );
        })}
        {lanes.map((lane, i) => {
          const xs = STATIONS.filter((s) => s.lane === i).map((s) => s.x);
          const y = LANE_Y[i];
          return (
            <g key={lane.title}>
              <text x={Math.min(...xs) - 28} y={y + 5} textAnchor="end" className={styles.laneTitle} fill={ink.ink}>
                {lane.title}
              </text>
              <line x1={Math.min(...xs)} x2={Math.max(...xs)} y1={y} y2={y} stroke={lane.color} strokeWidth="3" />
            </g>
          );
        })}
        {STATIONS.map((s) => {
          const m = getModule(s.id)!;
          const y = LANE_Y[s.lane];
          const color = lanes[s.lane].color;
          return (
            <a key={s.id} href={`#${m.route}`} className={styles.station} aria-label={`${topicNumber(s.id)} ${m.title}`}>
              <rect x={s.x - 62} y={y - 40} width="124" height="80" fill="transparent" />
              <text x={s.x} y={y - 17} textAnchor="middle" className={styles.stationNumber} fill={ink.muted}>
                {topicNumber(s.id)}
              </text>
              <circle cx={s.x} cy={y} r="8" fill={ink.plot} stroke={color} strokeWidth="2.5" className={styles.stationDot} style={{ ['--lane' as string]: color }} />
              <text x={s.x} y={y + 28} textAnchor="middle" className={styles.stationLabel} fill={ink.ink}>
                {s.short}
              </text>
            </a>
          );
        })}
      </svg>
      <figcaption id="conn-cap" className={styles.caption}>
        <span className={styles.figNo}>Figure 1.</span> How the topics connect. Each line is a track; dashed links show where one idea
        feeds another: arc length is a Riemann sum of tiny segments, and rebuilding a path from velocity is motion on a line done in two
        directions at once.
      </figcaption>
    </figure>
  );
}
