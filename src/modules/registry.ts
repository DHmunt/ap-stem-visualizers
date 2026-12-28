export type SectionId = 'I' | 'P' | 'V';

export interface Section {
  id: SectionId;
  title: string;
  /** One or two sentences on what the track is about. */
  intro: string;
  /** Everything a student should be able to do, each tied to the module that teaches it. */
  checklist: { text: string; module: string }[];
}

export interface ModuleEntry {
  id: string;
  title: string;
  section: SectionId;
  /** Plain hash name used in the address bar, e.g. "i1-riemann-sums". */
  route: string;
  /** The question the module answers, shown on the home page and as the page title. */
  question: string;
  prerequisites: string[];
  leadsTo: string[];
  bcOnly: boolean;
}

export const sections: Section[] = [
  {
    id: 'I',
    title: 'Integration',
    intro:
      'An integral adds up infinitely many tiny pieces. Everything in this track is that one idea, used to measure area, change, motion and volume.',
    checklist: [
      { text: 'Explain a definite integral as the limit of Riemann sums, and read it as signed area.', module: 'I1' },
      { text: 'Compute left, right, midpoint and trapezoid sums from a graph or table, and tell over- from underestimates.', module: 'I1' },
      { text: 'Use A(x) = ∫ₐˣ f(t) dt and A′(x) = f(x), including the chain-rule version d/dx ∫ from a to g(x) of f(t) dt = f(g(x))·g′(x).', module: 'I2' },
      { text: 'Find where A(x) increases, decreases and has extrema from the graph of f.', module: 'I2' },
      { text: 'Evaluate ∫ₐᵇ f(x) dx = F(b) − F(a) with any antiderivative F.', module: 'I2' },
      { text: 'Find position from velocity and an initial condition, and tell displacement from total distance.', module: 'I3' },
      { text: 'Find the average value of a function on an interval.', module: 'I3' },
      { text: 'Spot the inside function u = g(x) whose derivative is also in the integrand.', module: 'I4' },
      { text: 'Rewrite the integral entirely in u, fixing constants (x dx = ½ du), and check by differentiating.', module: 'I4' },
      { text: 'Change the limits of a definite integral along with the variable.', module: 'I4' },
      { text: 'Integrate by parts and by partial fractions (BC).', module: 'I5' },
      { text: 'Evaluate improper integrals as limits, and know when ∫ 1/xᵖ converges (BC).', module: 'I6' },
      { text: 'Find the area between curves with vertical or horizontal slices, splitting where they cross.', module: 'I7' },
      { text: 'Find volumes by discs, washers and known cross-sections.', module: 'I8' },
    ],
  },
  {
    id: 'P',
    title: 'Parametric equations',
    intro:
      'A parametric curve is a path traced over time: x and y each depend on t. The picture shows where the particle went, but not when.',
    checklist: [
      { text: 'Read a parametric curve as motion: where the particle is, which way it moves, and when.', module: 'P1' },
      { text: 'Find dy/dx = (dy/dt)/(dx/dt), and the horizontal and vertical tangents.', module: 'P2' },
      { text: 'Find d²y/dx² = [d/dt(dy/dx)] / (dx/dt) and use it for concavity.', module: 'P2' },
      { text: 'Find arc length with ∫√((dx/dt)² + (dy/dt)²) dt, and with ∫√(1 + (dy/dx)²) dx for y = f(x).', module: 'P3' },
    ],
  },
  {
    id: 'V',
    title: 'Vector-valued functions',
    intro:
      'A vector-valued function packs a parametric curve into one object, r(t) = ⟨x(t), y(t)⟩. Differentiate it to get velocity and acceleration; integrate velocity to get back to position.',
    checklist: [
      { text: 'Find velocity v = r′ and acceleration a = v′, and draw them at the particle.', module: 'V1' },
      { text: 'Find speed |v(t)| and decide whether the particle is speeding up or slowing down.', module: 'V1' },
      { text: 'Find position from velocity and a starting point by integrating each component.', module: 'V2' },
      { text: 'Find distance traveled ∫|v(t)| dt, and tell it from the size of the displacement.', module: 'V2' },
    ],
  },
];

type RawEntry = Omit<ModuleEntry, 'leadsTo' | 'route'> & { slug: string };

const raw: RawEntry[] = [
  { id: 'I1', slug: 'riemann-sums', section: 'I', title: 'Riemann sums and the definite integral', prerequisites: [], bcOnly: false,
    question: 'How can adding up rectangles give an exact area?' },
  { id: 'I2', slug: 'fundamental-theorem', section: 'I', title: 'Accumulation and the Fundamental Theorem', prerequisites: ['I1'], bcOnly: false,
    question: 'Why is the slope of the area function equal to the height of f?' },
  { id: 'I3', slug: 'motion-on-a-line', section: 'I', title: 'Net change and motion on a line', prerequisites: ['I2'], bcOnly: false,
    question: 'How does the area under a velocity graph tell you where a particle ends up?' },
  { id: 'I4', slug: 'u-substitution', section: 'I', title: 'u-substitution, step by step', prerequisites: ['I2'], bcOnly: false,
    question: 'How do you choose u, and why does substituting work?' },
  { id: 'I5', slug: 'parts-and-partial-fractions', section: 'I', title: 'Integration by parts and partial fractions', prerequisites: ['I4'], bcOnly: true,
    question: 'What are integration by parts and partial fractions doing to the area?' },
  { id: 'I6', slug: 'improper-integrals', section: 'I', title: 'Improper integrals', prerequisites: ['I2'], bcOnly: true,
    question: 'How can a region that goes on forever have a finite area?' },
  { id: 'I7', slug: 'area-between-curves', section: 'I', title: 'Area between curves', prerequisites: ['I1'], bcOnly: false,
    question: 'How do you set up the area between two curves, and which way should you slice?' },
  { id: 'I8', slug: 'volumes', section: 'I', title: 'Volumes: discs, washers and cross-sections', prerequisites: ['I7'], bcOnly: false,
    question: 'How does stacking thin slices build a 3D volume?' },

  { id: 'P1', slug: 'parametric-curves', section: 'P', title: 'Parametric curves', prerequisites: [], bcOnly: true,
    question: 'What does a parametric curve show, and what does it hide?' },
  { id: 'P2', slug: 'parametric-derivatives', section: 'P', title: 'Slope and concavity of parametric curves', prerequisites: ['P1'], bcOnly: true,
    question: 'Why is dy/dx equal to (dy/dt) ÷ (dx/dt)?' },
  { id: 'P3', slug: 'arc-length', section: 'P', title: 'Arc length', prerequisites: ['P2', 'I1'], bcOnly: true,
    question: 'How do you measure the length of a curve?' },

  { id: 'V1', slug: 'motion-vectors', section: 'V', title: 'Position, velocity and acceleration vectors', prerequisites: ['P2'], bcOnly: true,
    question: 'What do the velocity and acceleration vectors tell you about the motion?' },
  { id: 'V2', slug: 'velocity-to-position', section: 'V', title: 'From velocity back to position', prerequisites: ['V1', 'I3', 'P3'], bcOnly: true,
    question: 'How do you rebuild a path from its velocity?' },
];

/** Every module, with leadsTo filled in from the other modules' prerequisites. */
export const modules: ModuleEntry[] = raw.map(({ slug, ...entry }) => ({
  ...entry,
  route: `${entry.id.toLowerCase()}-${slug}`,
  leadsTo: raw.filter((other) => other.prerequisites.includes(entry.id)).map((other) => other.id),
}));

const byId = new Map(modules.map((m) => [m.id, m]));
const byRoute = new Map(modules.map((m) => [m.route, m]));

export function getModule(id: string): ModuleEntry | undefined {
  return byId.get(id);
}

export function getModuleByRoute(route: string): ModuleEntry | undefined {
  return byRoute.get(route);
}

export function getSection(id: SectionId): Section {
  return sections.find((s) => s.id === id)!;
}
