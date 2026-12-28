import { useEffect, useRef, useState } from 'react';
import { ControlRow, Segmented } from '../../components/controls';
import { FormulaLink, type FormulaTerm } from '../../components/FormulaLink';
import { ModuleLayout } from '../../components/ModuleLayout';
import { PredictPrompt } from '../../components/PredictPrompt';
import { Tabs } from '../../components/Tabs';
import { Tex } from '../../components/Tex';
import { UPanel, USUBS } from './StripPicture';
import styles from './USub.module.css';

type Tab = 'spot' | 'steps' | 'why';

/* Color code used everywhere on this page:
   \htmlClass{cu}{…}  the inside function, u          (amber)
   \htmlClass{cdu}{…} its derivative times dx, du     (teal)
   \htmlClass{ck}{…}  a constant you fixed            (pink) */

/* ---------------- Spot u ---------------- */

type Verdict = 'best' | 'works' | 'no';

interface SpotOption {
  key: string;
  tex: string;
  verdict: Verdict;
  why: string;
  /** The substitution, line by line, when this choice works. */
  chain?: string[];
}

interface SpotProblem {
  id: string;
  /** Pieces are wrapped in \htmlClass{opt-KEY}{…} so they can be clicked. */
  tex: string;
  options: SpotOption[];
}

const SPOT: SpotProblem[] = [
  {
    id: 'cos',
    tex: '\\int \\htmlClass{opt-2x}{2x}\\,\\htmlClass{opt-cos}{\\cos\\!\\big(\\htmlClass{opt-x2}{x^2}\\big)}\\,dx',
    options: [
      { key: 'x2', tex: 'x^2', verdict: 'best', why: 'x² is inside the cosine, and its derivative, 2x, is sitting right outside. That’s the pattern.',
        chain: ['\\htmlClass{cu}{u = x^2}, \\quad \\htmlClass{cdu}{du = 2x\\,dx}', '\\int \\cos(\\htmlClass{cu}{u})\\,\\htmlClass{cdu}{du} = \\sin u + C', '= \\sin(x^2) + C'] },
      { key: '2x', tex: '2x', verdict: 'no', why: 'With u = 2x, du = 2 dx, and cos(x²) would have to become cos(u²/4), with the 2x still left over. Nothing gets simpler.' },
      { key: 'cos', tex: '\\cos(x^2)', verdict: 'no', why: 'Then du = −2x sin(x²) dx. There is no sin(x²) in the integral, so du isn’t there to swap in.' },
    ],
  },
  {
    id: 'power',
    tex: '\\int \\htmlClass{opt-x3}{x^3}\\,\\htmlClass{opt-pow}{\\big(\\htmlClass{opt-in}{x^4+1}\\big)^5}\\,dx',
    options: [
      { key: 'in', tex: 'x^4+1', verdict: 'best', why: 'x⁴ + 1 is inside the power. Its derivative is 4x³, and x³ is outside, off only by the constant 4, which you can fix.',
        chain: ['\\htmlClass{cu}{u = x^4+1}, \\quad \\htmlClass{cdu}{du = 4x^3\\,dx} \\;\\Rightarrow\\; x^3\\,dx = \\htmlClass{ck}{\\tfrac14}\\,du', '\\htmlClass{ck}{\\tfrac14}\\int \\htmlClass{cu}{u}^5\\,du = \\tfrac{u^6}{24} + C', '= \\tfrac{(x^4+1)^6}{24} + C'] },
      { key: 'x3', tex: 'x^3', verdict: 'no', why: 'Then du = 3x² dx. There’s no x² outside, and x⁴ + 1 can’t be written neatly in terms of x³.' },
      { key: 'pow', tex: '(x^4+1)^5', verdict: 'works', why: 'It works, but it’s messy: du = 20x³(x⁴+1)⁴ dx leaves a (x⁴+1) = u^(1/5) to deal with. Choosing the inside of the power is cleaner.' },
    ],
  },
  {
    id: 'exp',
    tex: '\\int \\htmlClass{opt-e}{e^{\\htmlClass{opt-3x}{3x}}}\\,dx',
    options: [
      { key: '3x', tex: '3x', verdict: 'best', why: 'The exponent is the inside function. du = 3 dx, so dx = ⅓ du.',
        chain: ['\\htmlClass{cu}{u = 3x}, \\quad \\htmlClass{cdu}{du = 3\\,dx} \\;\\Rightarrow\\; dx = \\htmlClass{ck}{\\tfrac13}\\,du', '\\htmlClass{ck}{\\tfrac13}\\int e^{\\htmlClass{cu}{u}}\\,du = \\tfrac13 e^{u} + C', '= \\tfrac13 e^{3x} + C'] },
      { key: 'e', tex: 'e^{3x}', verdict: 'works', why: 'This also works: du = 3e^(3x) dx, so the whole integral is ∫ ⅓ du = ⅓u + C = ⅓e^(3x) + C. Often more than one u works.' },
    ],
  },
  {
    id: 'log',
    tex: '\\int \\frac{\\htmlClass{opt-ln}{\\ln x}}{\\htmlClass{opt-x}{x}}\\,dx',
    options: [
      { key: 'ln', tex: '\\ln x', verdict: 'best', why: 'The derivative of ln x is 1/x, and dividing by x is the same as multiplying by 1/x. So du = (1/x) dx is already in the integral.',
        chain: ['\\htmlClass{cu}{u = \\ln x}, \\quad \\htmlClass{cdu}{du = \\tfrac{1}{x}\\,dx}', '\\int \\htmlClass{cu}{u}\\,\\htmlClass{cdu}{du} = \\tfrac{u^2}{2} + C', '= \\tfrac{(\\ln x)^2}{2} + C'] },
      { key: 'x', tex: 'x', verdict: 'no', why: 'u = x just renames x: du = dx and the integral looks exactly the same. A useful u has to change something.' },
    ],
  },
  {
    id: 'frac',
    tex: '\\int \\frac{\\htmlClass{opt-top}{x}}{\\htmlClass{opt-bot}{\\htmlClass{opt-sq}{x^2}+9}}\\,dx',
    options: [
      { key: 'bot', tex: 'x^2+9', verdict: 'best', why: 'Try the denominator. Its derivative is 2x, and x is on top, off by the constant 2.',
        chain: ['\\htmlClass{cu}{u = x^2+9}, \\quad \\htmlClass{cdu}{du = 2x\\,dx} \\;\\Rightarrow\\; x\\,dx = \\htmlClass{ck}{\\tfrac12}\\,du', '\\htmlClass{ck}{\\tfrac12}\\int \\frac{du}{\\htmlClass{cu}{u}} = \\tfrac12 \\ln|u| + C', '= \\tfrac12 \\ln(x^2+9) + C'] },
      { key: 'sq', tex: 'x^2', verdict: 'works', why: 'Also works: du = 2x dx and the bottom becomes u + 9, giving ½ ln(u + 9) + C. Same answer.' },
      { key: 'top', tex: 'x', verdict: 'no', why: 'u = x changes nothing: du = dx.' },
    ],
  },
  {
    id: 'trig',
    tex: '\\int \\htmlClass{opt-sin}{\\sin x}\\,\\htmlClass{opt-cosx}{\\cos x}\\,dx',
    options: [
      { key: 'sin', tex: '\\sin x', verdict: 'best', why: 'du = cos x dx, which is right there.',
        chain: ['\\htmlClass{cu}{u = \\sin x}, \\quad \\htmlClass{cdu}{du = \\cos x\\,dx}', '\\int \\htmlClass{cu}{u}\\,\\htmlClass{cdu}{du} = \\tfrac{u^2}{2} + C', '= \\tfrac{\\sin^2 x}{2} + C'] },
      { key: 'cosx', tex: '\\cos x', verdict: 'best', why: 'Also right: du = −sin x dx, giving −cos²x/2 + C. It looks different, but −cos²x/2 = sin²x/2 − ½: the two answers differ only by a constant, which the +C absorbs.',
        chain: ['\\htmlClass{cu}{u = \\cos x}, \\quad \\htmlClass{cdu}{du = -\\sin x\\,dx}', '-\\int \\htmlClass{cu}{u}\\,\\htmlClass{cdu}{du} = -\\tfrac{u^2}{2} + C', '= -\\tfrac{\\cos^2 x}{2} + C'] },
    ],
  },
  {
    id: 'trap',
    tex: '\\int \\cos\\!\\big(\\htmlClass{opt-x2b}{x^2}\\big)\\,dx',
    options: [
      { key: 'x2b', tex: 'x^2', verdict: 'no', why: 'Trap! du = 2x dx, but there’s no x outside to build du from. Constants can be fixed; a missing x can’t. This integral has no antiderivative made of familiar functions at all.' },
    ],
  },
];

const VERDICT_TEXT: Record<Verdict, string> = { best: 'This u works', works: 'This works too', no: 'This u won’t work' };

function SpotPanel() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  const p = SPOT[i];
  const ref = useRef<HTMLDivElement>(null);
  const choice = p.options.find((o) => o.key === picked) ?? null;

  const pick = (key: string) => {
    setPicked(key);
    const opt = p.options.find((o) => o.key === key);
    const scored = p.options.some((o) => o.verdict === 'best');
    if (opt && scored && !(p.id in firstTry)) setFirstTry((f) => ({ ...f, [p.id]: opt.verdict === 'best' }));
  };

  // Make each option piece of the rendered integral clickable.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const cleanups: (() => void)[] = [];
    for (const opt of p.options) {
      root.querySelectorAll<HTMLElement>(`.opt-${opt.key}`).forEach((el) => {
        el.classList.add(styles.pickable);
        if (picked === opt.key) el.classList.add(opt.verdict === 'no' ? styles.pickedNo : styles.pickedYes);
        else el.classList.remove(styles.pickedNo, styles.pickedYes);
        const onClick = (e: Event) => {
          e.stopPropagation();
          pick(opt.key);
        };
        el.addEventListener('click', onClick);
        cleanups.push(() => el.removeEventListener('click', onClick));
      });
    }
    return () => cleanups.forEach((fn) => fn());
  });

  const score = Object.values(firstTry).filter(Boolean).length;

  return (
    <div className={styles.spot}>
      <div className={styles.spotHead}>
        <span className={styles.counter}>
          Problem {i + 1} of {SPOT.length}
        </span>
        <span className={styles.counter}>
          Right on the first try: {score} of {Object.keys(firstTry).length}
        </span>
      </div>
      <p className={styles.instruction}>Click the part of the integral you’d call u, or pick it from the buttons.</p>
      <div ref={ref} className={styles.bigMath}>
        <Tex tex={p.tex} display />
      </div>
      <div className={styles.optionRow} role="group" aria-label="Choices for u">
        {p.options.map((o) => (
          <button
            key={o.key}
            type="button"
            className={`${styles.optionBtn} ${picked === o.key ? (o.verdict === 'no' ? styles.btnNo : styles.btnYes) : ''}`}
            onClick={() => pick(o.key)}
          >
            u = <Tex tex={o.tex} />
          </button>
        ))}
      </div>

      {choice ? (
        <div className={`${styles.verdict} ${choice.verdict === 'no' ? styles.verdictNo : styles.verdictYes}`} role="status">
          <p className={styles.verdictTitle}>{VERDICT_TEXT[choice.verdict]}</p>
          <p>{choice.why}</p>
          {choice.chain ? (
            <div className={styles.chain}>
              {choice.chain.map((line, k) => (
                <div key={k} className={styles.chainLine} style={{ animationDelay: `${k * 120}ms` }}>
                  <Tex tex={line} display />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={styles.nav}>
        <button type="button" className={styles.navBtn} disabled={i === 0} onClick={() => { setI(i - 1); setPicked(null); }}>
          Previous problem
        </button>
        <button type="button" className={styles.navBtnMain} disabled={i === SPOT.length - 1} onClick={() => { setI(i + 1); setPicked(null); }}>
          Next problem
        </button>
      </div>
    </div>
  );
}

/* ---------------- Step by step ---------------- */

interface Step {
  title: string;
  tex: string;
  say: string;
}

interface Example {
  id: string;
  label: string;
  steps: Step[];
}

const EXAMPLES: Example[] = [
  {
    id: 'A',
    label: '\\int x\\cos(x^2)\\,dx',
    steps: [
      { title: 'Find the inside function', tex: '\\int x\\cos\\!\\big(\\htmlClass{cu}{x^2}\\big)\\,dx', say: 'x² sits inside the cosine. Its derivative is 2x, and there is an x outside. That match is the signal.' },
      { title: 'Name it u and take du', tex: '\\htmlClass{cu}{u = x^2} \\qquad \\htmlClass{cdu}{du = 2x\\,dx}', say: 'Differentiate u with respect to x and multiply by dx.' },
      { title: 'Match what’s in the integral', tex: '\\htmlClass{cdu}{x\\,dx} = \\htmlClass{ck}{\\tfrac12}\\,\\htmlClass{cdu}{du}', say: 'The integral has x dx, not 2x dx. Divide du = 2x dx by 2. A constant can always be fixed like this.' },
      { title: 'Rewrite everything in u', tex: '\\int \\cos\\!\\big(\\htmlClass{cu}{x^2}\\big)\\,\\htmlClass{cdu}{x\\,dx} = \\int \\cos(\\htmlClass{cu}{u})\\cdot\\htmlClass{ck}{\\tfrac12}\\,\\htmlClass{cdu}{du} = \\htmlClass{ck}{\\tfrac12}\\int \\cos u\\,du', say: 'No x is left anywhere. If one were, this choice of u wouldn’t work (or you’d have to solve u = x² for x).' },
      { title: 'Integrate in u', tex: '\\tfrac12 \\sin u + C', say: 'This should be a basic antiderivative now. That’s the point of substituting.' },
      { title: 'Put x back', tex: '\\tfrac12 \\sin\\!\\big(\\htmlClass{cu}{x^2}\\big) + C', say: 'Replace u with x² so the answer is in the original variable.' },
      { title: 'Check by differentiating', tex: '\\frac{d}{dx}\\Big[\\tfrac12\\sin(x^2)\\Big] = \\tfrac12\\cos(x^2)\\cdot\\htmlClass{cdu}{2x} = x\\cos(x^2)\\ \\checkmark', say: 'The chain rule gives back exactly the integrand. u-substitution is the chain rule run backward.' },
    ],
  },
  {
    id: 'B',
    label: '\\int_0^2 \\frac{x}{1+x^2}\\,dx',
    steps: [
      { title: 'Find the inside function', tex: '\\int_0^2 \\frac{x}{\\htmlClass{cu}{1+x^2}}\\,dx', say: 'Try the denominator. Its derivative is 2x, and x is on top.' },
      { title: 'Name it u and take du', tex: '\\htmlClass{cu}{u = 1+x^2} \\qquad \\htmlClass{cdu}{du = 2x\\,dx}', say: 'Same move as always.' },
      { title: 'Match what’s in the integral', tex: '\\htmlClass{cdu}{x\\,dx} = \\htmlClass{ck}{\\tfrac12}\\,\\htmlClass{cdu}{du}', say: 'The top is x dx, so divide by 2.' },
      { title: 'Change the limits', tex: 'x = 0 \\Rightarrow u = 1 + 0^2 = \\htmlClass{cu}{1} \\qquad x = 2 \\Rightarrow u = 1 + 2^2 = \\htmlClass{cu}{5}', say: 'The limits are values of x. Push each one through u = 1 + x² to get the limits in u.' },
      { title: 'Rewrite everything in u', tex: '\\int_0^2 \\frac{\\htmlClass{cdu}{x\\,dx}}{\\htmlClass{cu}{1+x^2}} = \\htmlClass{ck}{\\tfrac12}\\int_{\\htmlClass{cu}{1}}^{\\htmlClass{cu}{5}} \\frac{\\htmlClass{cdu}{du}}{\\htmlClass{cu}{u}}', say: 'Integrand, dx and limits all switch to u at once.' },
      { title: 'Integrate and evaluate', tex: '\\tfrac12 \\ln u\\,\\Big|_{1}^{5} = \\tfrac12(\\ln 5 - \\ln 1) = \\tfrac12\\ln 5 \\approx 0.8047', say: 'Because the limits are already in u, there’s no need to go back to x.' },
    ],
  },
  {
    id: 'C',
    label: '\\int x^3(x^4+1)^5\\,dx',
    steps: [
      { title: 'Find the inside function', tex: '\\int x^3\\big(\\htmlClass{cu}{x^4+1}\\big)^5\\,dx', say: 'The inside of a power is a classic choice. Its derivative, 4x³, matches the x³ outside up to a 4.' },
      { title: 'Name it u and take du', tex: '\\htmlClass{cu}{u = x^4+1} \\qquad \\htmlClass{cdu}{du = 4x^3\\,dx}', say: 'Write du down before you touch the integral.' },
      { title: 'Match what’s in the integral', tex: '\\htmlClass{cdu}{x^3\\,dx} = \\htmlClass{ck}{\\tfrac14}\\,\\htmlClass{cdu}{du}', say: 'Divide by 4.' },
      { title: 'Rewrite everything in u', tex: '\\int \\big(\\htmlClass{cu}{x^4+1}\\big)^5\\,\\htmlClass{cdu}{x^3\\,dx} = \\htmlClass{ck}{\\tfrac14}\\int \\htmlClass{cu}{u}^5\\,\\htmlClass{cdu}{du}', say: 'A scary power turned into the plain power rule.' },
      { title: 'Integrate in u', tex: '\\tfrac14\\cdot\\frac{u^6}{6} + C = \\frac{u^6}{24} + C', say: 'Power rule: add one to the exponent and divide by the new exponent.' },
      { title: 'Put x back', tex: '\\frac{(\\htmlClass{cu}{x^4+1})^6}{24} + C', say: 'Never expand (x⁴ + 1)⁵; substitution saved you from it.' },
      { title: 'Check by differentiating', tex: '\\frac{d}{dx}\\frac{(x^4+1)^6}{24} = \\frac{6(x^4+1)^5\\cdot \\htmlClass{cdu}{4x^3}}{24} = x^3(x^4+1)^5\\ \\checkmark', say: 'The 6 and the 4 cancel the 24 exactly.' },
    ],
  },
  {
    id: 'D',
    label: '\\int_1^e \\frac{(\\ln x)^2}{x}\\,dx',
    steps: [
      { title: 'Find the inside function', tex: '\\int_1^e \\frac{(\\htmlClass{cu}{\\ln x})^2}{x}\\,dx', say: 'ln x is being squared. Its derivative is 1/x, and the integral divides by x.' },
      { title: 'Name it u and take du', tex: '\\htmlClass{cu}{u = \\ln x} \\qquad \\htmlClass{cdu}{du = \\tfrac{1}{x}\\,dx}', say: 'Here du is already sitting in the integral exactly. No constant to fix.' },
      { title: 'Change the limits', tex: 'x = 1 \\Rightarrow u = \\ln 1 = \\htmlClass{cu}{0} \\qquad x = e \\Rightarrow u = \\ln e = \\htmlClass{cu}{1}', say: 'Push each x-limit through u = ln x.' },
      { title: 'Rewrite everything in u', tex: '\\int_1^e (\\htmlClass{cu}{\\ln x})^2\\,\\htmlClass{cdu}{\\tfrac{1}{x}\\,dx} = \\int_{\\htmlClass{cu}{0}}^{\\htmlClass{cu}{1}} \\htmlClass{cu}{u}^2\\,\\htmlClass{cdu}{du}', say: 'Read the fraction as (ln x)² times (1/x) dx.' },
      { title: 'Integrate and evaluate', tex: '\\frac{u^3}{3}\\Big|_0^1 = \\frac13', say: 'Done, without ever going back to x.' },
    ],
  },
  {
    id: 'E',
    label: '\\int x\\sqrt{x+1}\\,dx',
    steps: [
      { title: 'Find the inside function', tex: '\\int x\\sqrt{\\htmlClass{cu}{x+1}}\\,dx', say: 'Inside the root is x + 1. Its derivative is just 1, so du = dx. But an extra x is outside.' },
      { title: 'Name it u and take du', tex: '\\htmlClass{cu}{u = x+1} \\qquad \\htmlClass{cdu}{du = dx}', say: 'So far so good.' },
      { title: 'Deal with the leftover x', tex: 'u = x + 1 \\;\\Rightarrow\\; \\htmlClass{ck}{x = u - 1}', say: 'When an x is left over, solve the u equation for x and substitute that too.' },
      { title: 'Rewrite everything in u', tex: '\\int \\htmlClass{ck}{(u-1)}\\sqrt{\\htmlClass{cu}{u}}\\,\\htmlClass{cdu}{du} = \\int \\big(u^{3/2} - u^{1/2}\\big)\\,du', say: 'Distribute so each piece is a plain power.' },
      { title: 'Integrate in u', tex: '\\tfrac25 u^{5/2} - \\tfrac23 u^{3/2} + C', say: 'Power rule on each piece.' },
      { title: 'Put x back', tex: '\\tfrac25 (\\htmlClass{cu}{x+1})^{5/2} - \\tfrac23 (\\htmlClass{cu}{x+1})^{3/2} + C', say: 'This back-substitution trick is how BC problems sometimes go one step further.' },
      { title: 'Check by differentiating', tex: '(x+1)^{3/2} - (x+1)^{1/2} = \\sqrt{x+1}\\,\\big[(x+1) - 1\\big] = x\\sqrt{x+1}\\ \\checkmark', say: 'Factor out √(x + 1) and the integrand reappears.' },
    ],
  },
];

function StepsPanel({ example, setExample, shown, setShown, locked }: {
  example: string;
  setExample: (id: string) => void;
  shown: number;
  setShown: (n: number) => void;
  locked: boolean;
}) {
  const ex = EXAMPLES.find((e) => e.id === example)!;
  const last = ex.steps.length - 1;
  const n = Math.min(shown, last);
  const listRef = useRef<HTMLOListElement>(null);
  // Keep the newest step in view inside the scrolling list.
  useEffect(() => {
    const list = listRef.current;
    const now = list?.lastElementChild as HTMLElement | null;
    if (list && now) list.scrollTop = now.offsetTop - list.offsetTop - 8;
  }, [n, example]);
  return (
    <div className={styles.steps}>
      <ControlRow>
        <Segmented
          label="Example"
          value={example}
          options={EXAMPLES.map((e) => ({ value: e.id, label: <Tex tex={e.label} /> }))}
          onChange={(id) => {
            setExample(id);
            setShown(0);
          }}
        />
      </ControlRow>

      <div className={styles.mirror} aria-label="The chain rule and u-substitution are mirror images">
        <div>
          <span className={styles.mirrorLabel}>Chain rule</span>
          <Tex tex="\frac{d}{dx}\,F\big(\htmlClass{cu}{g(x)}\big) = F'\big(\htmlClass{cu}{g(x)}\big)\cdot \htmlClass{cdu}{g'(x)}" />
        </div>
        <div className={styles.mirrorArrow} aria-hidden="true">
          <svg width="40" height="24" viewBox="0 0 40 24">
            <path d="M4 12 H36 M28 4 L36 12 L28 20 M12 4 L4 12 L12 20" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <div>
          <span className={styles.mirrorLabel}>u-substitution</span>
          <Tex tex="\int f\big(\htmlClass{cu}{g(x)}\big)\,\htmlClass{cdu}{g'(x)\,dx} = \int f(\htmlClass{cu}{u})\,\htmlClass{cdu}{du}" />
        </div>
      </div>

      <ol ref={listRef} className={styles.stepList}>
        {ex.steps.slice(0, n + 1).map((s, k) => (
          <li key={`${ex.id}-${k}`} className={`${styles.step} ${k === n ? styles.stepNow : ''}`}>
            <div className={styles.stepTitle}>
              <span className={styles.stepNum}>{k + 1}</span>
              {s.title}
            </div>
            <div className={styles.stepMath}>
              <Tex tex={s.tex} display />
            </div>
            <p className={styles.stepSay}>{s.say}</p>
          </li>
        ))}
      </ol>

      <div className={styles.nav}>
        <button type="button" className={styles.navBtn} disabled={n === 0} onClick={() => setShown(n - 1)}>
          Back
        </button>
        <button type="button" className={styles.navBtnMain} disabled={n === last || locked} onClick={() => setShown(n + 1)}>
          {locked ? 'Make your prediction first' : n === last ? 'Done' : `Next step (${n + 2} of ${last + 1})`}
        </button>
        <button type="button" className={styles.navBtn} disabled={n === last || locked} onClick={() => setShown(last)}>
          Show all steps
        </button>
      </div>
      <p className={styles.legend}>
        <span className={styles.keyU}>u, the inside function</span>
        <span className={styles.keyDu}>du, its derivative times dx</span>
        <span className={styles.keyK}>a constant or x you fixed</span>
      </p>
    </div>
  );
}

/* ---------------- module ---------------- */

const TEX =
  '\\int \\htmlClass{term-f}{f}\\big(\\htmlClass{term-g}{g(x)}\\big)\\,\\htmlClass{term-du}{g\'(x)\\,dx} \\;=\\; \\int_{\\htmlClass{term-lim}{g(a)}}^{\\htmlClass{term-lim}{g(b)}} \\htmlClass{term-f}{f}(\\htmlClass{term-g}{u})\\,\\htmlClass{term-du}{du}';

const TERMS: FormulaTerm[] = [
  { key: 'g', role: 'area', tex: 'g(x) \\to u', text: 'The inside function. Name it u.' },
  { key: 'du', role: 'area2', tex: "g'(x)\\,dx \\to du", text: 'Its derivative times dx. That piece of the integrand becomes du. In the strip picture, it’s each strip’s new width.' },
  { key: 'f', role: 'f', tex: 'f', text: 'The outside function. It doesn’t change; it just takes u as its input.' },
  { key: 'lim', role: 'area', tex: 'g(a),\\ g(b)', text: 'For a definite integral, the limits go through g too.' },
];

export function USub() {
  const [tab, setTab] = useState<Tab>('spot');
  const [example, setExample] = useState('A');
  const [shown, setShown] = useState(0);
  const [locked, setLocked] = useState(false);
  const [uPick, setUPick] = useState(USUBS[2].id);

  const model = (
    <>
      <Tabs
        label="Part"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'spot', label: 'Spot the u' },
          { value: 'steps', label: 'Step by step' },
          { value: 'why', label: 'Why it works' },
        ]}
      />
      {tab === 'spot' ? <SpotPanel /> : null}
      {tab === 'steps' ? (
        <StepsPanel example={example} setExample={setExample} shown={shown} setShown={setShown} locked={locked} />
      ) : null}
      {tab === 'why' ? (
        <>
          <p className={styles.instruction}>
            The same area, sliced two ways. Every strip in x has a partner in u with exactly the same area: it gets wider by g′(x) and shorter by the same factor.
          </p>
          <UPanel hiding={false} pick={uPick} setPick={setUPick} />
        </>
      ) : null}
    </>
  );

  return (
    <ModuleLayout
      id="I4"
      model={model}
      keyIdeas={[
        <><strong>u-substitution is the chain rule run backward.</strong> The chain rule says d/dx F(g(x)) = F′(g(x))·g′(x). So when an integrand looks like f(g(x))·g′(x), its antiderivative is F(g(x)) + C.</>,
        <><strong>Look for an inside function whose derivative is also there.</strong> Good places to look: inside a power, under a root, inside sin or cos, in an exponent, or the whole denominator. Then check that its derivative (up to a constant) multiplies everything else.</>,
        <><strong>Constants can be fixed; variables can’t.</strong> If du = 2x dx but the integral has x dx, write x dx = ½ du. But if du would need an x that isn’t there, as in ∫cos(x²) dx, that u won’t work.</>,
        <><strong>Every x has to go.</strong> After substituting, only u and du may remain. If an x is left over, either pick a different u or solve u’s equation for x (u = x + 1 means x = u − 1).</>,
        <><strong>For definite integrals, change the limits.</strong> The limits are x-values; push them through u = g(x). Then you never need to go back to x.</>,
        <><strong>Always check by differentiating.</strong> Your answer’s derivative should be exactly the integrand. A missing ½ shows up immediately.</>,
        <><strong>Patterns worth memorizing:</strong> ∫ g′/g dx = ln|g| + C; ∫ e^g·g′ dx = e^g + C; ∫ gⁿ·g′ dx = gⁿ⁺¹/(n + 1) + C; ∫ cos(g)·g′ dx = sin(g) + C.</>,
      ]}
      notice={[
        <>In <strong>Spot the u</strong>, try the wrong choices on purpose and read why each one fails. Knowing why a u fails is half the skill.</>,
        <>In <strong>Step by step</strong>, before you press Next, say the next step out loud. Then check yourself.</>,
        <>Example 5, ∫ x√(x + 1) dx, has an x left over after substituting. Watch how solving u = x + 1 for x rescues it.</>,
        <>In <strong>Why it works</strong>, drag the highlighted strip. Its partner in u is a different shape but always the same area.</>,
      ]}
      predict={
        <PredictPrompt
          question={<>∫ x cos(x²) dx with u = x², so du = 2x dx. What does the x dx in the integral become?</>}
          options={[
            { id: 'du', label: 'du' },
            { id: '2du', label: '2 du' },
            { id: 'half', label: '½ du' },
            { id: 'xdu', label: 'x du' },
          ]}
          correct="half"
          explanation={<>du = 2x dx, so dividing both sides by 2 gives x dx = ½ du. The integral becomes ½∫cos u du = ½ sin(x²) + C. Forgetting the ½ gives an answer whose derivative is twice the integrand.</>}
          checkHint="Press Next step to see the match, then keep going to the check at the end."
          onSetup={() => {
            setTab('steps');
            setExample('A');
            setShown(1);
            setLocked(true);
          }}
          onReveal={() => setLocked(false)}
        />
      }
      math={<FormulaLink tex={TEX} terms={TERMS} caption="Amber is u, teal is du: the same color code as the steps. Leave the limits off for an indefinite integral, and put x back at the end." />}
      misconception={{
        claim: '“Just swap x for u and dx for du.”',
        disproof: (
          <>
            For ∫ x cos(x²) dx, swapping blindly gives ∫cos u du = sin(x²) + C. Differentiate that: 2x cos(x²), twice the integrand. dx
            and du are different sizes, du = 2x dx, so the x dx in the integral is only ½ du. Step 3 of example 1 shows the fix.
          </>
        ),
      }}
      onTheExam={[
        <>Multiple choice loves “Using u = x², ∫₀² x f(x²) dx is equivalent to…”. The answer is ½∫₀⁴ f(u) du: watch both the ½ and the new limits.</>,
        <>On free response, show u, du and the new limits. An integral with u inside but x-limits loses the point.</>,
        <>Indefinite integrals need + C and the answer back in x.</>,
        <>If you’re stuck, try the denominator or whatever is inside the “hardest” function. If no x is left over, you chose well.</>,
      ]}
    />
  );
}
