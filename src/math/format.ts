const MINUS = '−';

/**
 * Formats a number for display. Non-finite values read "undefined", never
 * NaN or Infinity. Uses a true minus sign.
 */
export function fmt(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return 'undefined';
  const abs = Math.abs(value);
  let text: string;
  if (abs !== 0 && (abs >= 1e6 || abs < 1e-4)) {
    text = abs.toExponential(2).replace('e+', 'e').replace('e', ' × 10^');
  } else {
    text = abs.toFixed(digits).replace(/\.?0+$/, '');
  }
  if (text === '0' || text === '') return '0';
  return value < 0 ? MINUS + text : text;
}

/** Like fmt, but always shows a sign (useful for errors and shifts). */
export function fmtSigned(value: number, digits = 4): string {
  const text = fmt(value, digits);
  if (text === 'undefined' || text === '0' || text.startsWith(MINUS)) return text;
  return '+' + text;
}
