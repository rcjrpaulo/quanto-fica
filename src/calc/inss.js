import { roundTo, nonNegative } from './util.js';

/**
 * INSS of employees (domestic and casual workers too): progressive rates, each applied only
 * to the slice of the salary that falls in its bracket, limited to the ceiling.
 * The total is added up before rounding (same as the formula with the "deduction" amount).
 */
export function employeeInss(base, t) {
  const b = nonNegative(base);
  const { brackets, ceiling } = t.inss;
  const taxBase = Math.min(b, ceiling);
  let previous = 0;
  let total = 0;
  const rows = [];
  for (const f of brackets) {
    if (taxBase > previous) {
      const slice = Math.min(taxBase, f.upTo) - previous;
      const value = slice * f.rate;
      total += value;
      rows.push({ from: previous, upTo: f.upTo, rate: f.rate, slice: roundTo(slice), value: roundTo(value) });
    }
    previous = f.upTo;
  }
  const value = roundTo(total);
  return {
    base: roundTo(b),
    taxBase: roundTo(taxBase),
    ceiling,
    aboveCeiling: b > ceiling,
    brackets: rows,
    value,
    effectiveRate: b > 0 ? value / b : 0,
  };
}

export const INSS_PLANS = {
  employee: 'Empregado CLT, doméstico ou avulso',
  'individual-standard': 'Contribuinte individual (autônomo) — plano normal',
  'individual-simplified': 'Contribuinte individual — plano simplificado',
  'individual-pj': 'Autônomo que presta serviço para empresa',
  'optional-standard': 'Facultativo — plano normal',
  'optional-simplified': 'Facultativo — plano simplificado',
  'optional-low-income': 'Facultativo de baixa renda (CadÚnico)',
};

/**
 * INSS of individual and optional contributors.
 * Standard plan: full rate over an amount between the minimum wage and the ceiling (gives the right to retire
 * by contribution time and to benefits above the minimum). Simplified and low income: over the minimum wage.
 */
export function contributorInss(base, plan, t) {
  const ci = t.inss.individualContributor;
  const minimum = t.minimumWage.monthly;
  const ceiling = t.inss.ceiling;
  const b = nonNegative(base);
  let rate;
  let taxBase;
  let remark = '';
  switch (plan) {
    case 'individual-standard':
    case 'optional-standard':
      rate = ci.standardRate;
      taxBase = Math.min(Math.max(b, minimum), ceiling);
      if (b < minimum) remark = 'below-minimum';
      else if (b > ceiling) remark = 'above-ceiling';
      break;
    case 'individual-simplified':
    case 'optional-simplified':
      rate = ci.simplifiedRate;
      taxBase = minimum;
      remark = 'over-minimum';
      break;
    case 'optional-low-income':
      rate = ci.lowIncomeRate;
      taxBase = minimum;
      remark = 'over-minimum';
      break;
    case 'individual-pj':
      rate = ci.companyWithheldRate;
      taxBase = Math.min(b, ceiling);
      if (b > ceiling) remark = 'above-ceiling';
      break;
    default:
      throw new Error('Unknown INSS plan: ' + plan);
  }
  const value = roundTo(taxBase * rate);
  return {
    plan,
    base: roundTo(b),
    taxBase: roundTo(taxBase),
    rate,
    value,
    remark,
    code: (ci.codes || {})[plan] || '',
  };
}
