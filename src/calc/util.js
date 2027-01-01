// Basic rounding and formatting functions, used in the build, in the tests and in the browser.

/** Rounds "half up" to N places, without the floating-point errors (e.g. 121.575 -> 121.58). */
export function roundTo(x, decimals = 2) {
  if (!Number.isFinite(x)) return 0;
  const f = 10 ** decimals;
  const sign = x < 0 ? -1 : 1;
  const r = Math.round(Number((Math.abs(x) * f).toFixed(6))) / f;
  return r === 0 ? 0 : sign * r;
}

function groupThousands(integer) {
  return String(integer).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1234.5 -> "1.234,50" */
export function num(x, decimals = 2) {
  const v = roundTo(Number(x) || 0, decimals);
  const [i, d] = Math.abs(v).toFixed(decimals).split('.');
  return (v < 0 ? '-' : '') + groupThousands(i) + (d ? ',' + d : '');
}

/** 1234.5 -> "R$ 1.234,50" (with a non-breaking space) */
export function brl(x) {
  const v = roundTo(Number(x) || 0);
  return (v < 0 ? '-' : '') + 'R$\u00a0' + num(Math.abs(v));
}

/** Amount in reais, without cents when it is round: 5000 -> "R$ 5.000"; 1621.5 -> "R$ 1.621,50" */
export function shortBrl(x) {
  const v = roundTo(Number(x) || 0);
  return Number.isInteger(v) ? 'R$\u00a0' + groupThousands(Math.abs(v)) : brl(v);
}

/** 0.075 -> "7,5%"; with fixed decimals if given */
export function pct(x, decimals) {
  const v = (Number(x) || 0) * 100;
  if (decimals !== undefined) return num(v, decimals) + '%';
  const s = roundTo(v, 4).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  return s.replace('.', ',') + '%';
}

/**
 * Reads a number typed in the Brazilian format: "5.000,50", "5000,5", "R$ 5.000", "5000.50".
 * A dot followed by exactly 3 digits (without a comma) is treated as a thousands separator.
 */
export function parseNumber(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : NaN;
  let s = String(text ?? '')
    .trim()
    .replace(/[R$\s\u00a0%]/g, '');
  if (!s) return NaN;
  const negative = s.startsWith('-');
  s = s.replace(/^[-+]/, '');
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
  const v = Number(s);
  return negative ? -v : v;
}

/** Guarantees a number >= 0 (empty or invalid fields become 0). */
export function nonNegative(x) {
  const v = Number(x);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function plural(n, one, many) {
  return n === 1 ? one : many;
}
