import { create, all, type MathNode } from 'mathjs';
import type { Fn } from './integrate';

const math = create(all, {});
const CONSTANTS = new Set(['pi', 'e', 'PI', 'E']);

export type ParseResult =
  | { ok: true; fn: Fn; tex: string; variable: string; expression: string }
  | { ok: false; error: string };

/**
 * Turns a typed expression such as "x^2 + sin(x)" into a function of one
 * variable. Uses mathjs's parser — never eval — and only accepts the allowed
 * variable names plus pi and e.
 */
export function parseFunction(expression: string, variables: string[] = ['x']): ParseResult {
  const text = expression.trim();
  if (text === '') return { ok: false, error: `Type a function of ${variables[0]}, such as ${variables[0]}^2.` };

  let node: MathNode;
  try {
    node = math.parse(text);
  } catch (err) {
    return { ok: false, error: `That expression couldn't be read: ${(err as Error).message}` };
  }

  const used = new Set<string>();
  const unknown: string[] = [];
  node.traverse((child, path, parent) => {
    if (!('isSymbolNode' in child) || !child.isSymbolNode) return;
    if (parent && 'isFunctionNode' in parent && parent.isFunctionNode && path === 'fn') return;
    const name = (child as unknown as { name: string }).name;
    if (variables.includes(name)) used.add(name);
    else if (!CONSTANTS.has(name)) unknown.push(name);
  });

  if (unknown.length > 0) {
    return {
      ok: false,
      error: `"${unknown[0]}" isn't defined here. Use ${variables.join(' or ')} as the variable.`,
    };
  }
  if (used.size > 1) {
    return { ok: false, error: `Use just one variable: ${variables.join(' or ')}.` };
  }
  const variable = used.size === 1 ? [...used][0] : variables[0];

  let compiled: ReturnType<MathNode['compile']>;
  try {
    compiled = node.compile();
  } catch (err) {
    return { ok: false, error: `That expression couldn't be read: ${(err as Error).message}` };
  }

  const fn: Fn = (x: number) => {
    try {
      const value = compiled.evaluate({ [variable]: x });
      return typeof value === 'number' ? value : NaN;
    } catch {
      return NaN;
    }
  };

  // Make sure it produces real numbers somewhere sensible.
  const probes = [-2, -1, -0.5, 0.25, 0.5, 1, 1.5, 2, 3];
  if (!probes.some((p) => Number.isFinite(fn(p)))) {
    return { ok: false, error: `That expression doesn't give real numbers for ${variable} between −2 and 3.` };
  }

  let tex: string;
  try {
    tex = node.toTex({ parenthesis: 'auto', implicit: 'hide' });
  } catch {
    tex = text;
  }
  return { ok: true, fn, tex, variable, expression: text };
}
