import { roundTo, nonNegative } from './util.js';

/** Applies the monthly progressive table to a tax base. */
export function taxFromTable(base, t) {
  const b = nonNegative(base);
  const brackets = t.irrf.brackets;
  let index = brackets.findIndex(f => f.upTo === null || b <= f.upTo);
  if (index < 0) index = brackets.length - 1;
  const f = brackets[index];
  const value = Math.max(0, roundTo(b * f.rate - f.deduction));
  // breakdown by bracket (didactic): how much of the tax comes from each slice of the base
  let previous = 0;
  const slices = [];
  for (const bracketRow of brackets) {
    const limit = bracketRow.upTo === null ? Infinity : bracketRow.upTo;
    if (b > previous) {
      const slice = Math.min(b, limit) - previous;
      slices.push({
        from: previous,
        upTo: bracketRow.upTo,
        rate: bracketRow.rate,
        slice: roundTo(slice),
        value: roundTo(slice * bracketRow.rate),
      });
    }
    previous = limit;
  }
  return { base: roundTo(b), bracket: index + 1, rate: f.rate, deduction: f.deduction, value, slices };
}

/**
 * Monthly tax reduction created by Law 15.270/2025 (in force since January 2026).
 * It looks at the taxable income of the month (gross, before the deductions):
 *  - up to the exemption limit: reduction of up to the maximum amount, zeroing the tax;
 *  - between the exemption limit and the partial limit: reduction = constant − coefficient × income;
 *  - above: no reduction.
 * The reduction never exceeds the calculated tax.
 */
export function monthlyReduction(income, tax, t) {
  const r = t.irrf.reduction;
  if (!r) return { value: 0, type: 'none', theoretical: 0 };
  const safeIncome = nonNegative(income);
  let theoretical = 0;
  let type = 'none';
  if (safeIncome <= r.exemptionLimit) {
    theoretical = r.maxReduction;
    type = 'total';
  } else if (safeIncome <= r.partialLimit) {
    theoretical = Math.max(0, roundTo(r.constant - r.coefficient * safeIncome));
    type = 'partial';
  }
  const value = Math.min(nonNegative(tax), theoretical);
  return { value: roundTo(value), type, theoretical: roundTo(theoretical) };
}

/**
 * Monthly IRRF (withholding income tax) on earnings from work.
 * Compares the legal deductions (INSS, dependents, alimony, others) with the simplified deduction and uses
 * whichever gives less tax. Then it applies the reduction of Law 15.270/2025.
 */
export function monthlyIrrf(input, t) {
  const income = nonNegative(input.income);
  const inss = nonNegative(input.inss);
  const dependents = Math.floor(nonNegative(input.dependents));
  const alimony = nonNegative(input.alimony);
  const others = nonNegative(input.otherTaxDeductions);
  const useSimplified = input.allowSimplified !== false;
  const useReduction = input.applyReduction !== false;

  const dependentsAmount = roundTo(dependents * t.irrf.dependentDeduction);
  const legalDeductions = roundTo(inss + dependentsAmount + alimony + others);
  const legal = taxFromTable(income - legalDeductions, t);
  const simplified = taxFromTable(income - t.irrf.simplifiedDeduction, t);

  const method = useSimplified && simplified.value < legal.value ? 'simplified' : 'legal';
  const chosen = method === 'simplified' ? simplified : legal;
  const reduction = useReduction
    ? monthlyReduction(income, chosen.value, t)
    : { value: 0, type: 'none', theoretical: 0 };
  const value = Math.max(0, roundTo(chosen.value - reduction.value));

  return {
    income: roundTo(income),
    deductions: {
      inss: roundTo(inss),
      dependents,
      dependentsAmount,
      alimony: roundTo(alimony),
      others: roundTo(others),
      total: legalDeductions,
    },
    simplifiedDeduction: t.irrf.simplifiedDeduction,
    legal,
    simplified,
    method,
    base: chosen.base,
    bracket: chosen.bracket,
    rate: chosen.rate,
    deduction: chosen.deduction,
    slices: chosen.slices,
    taxBeforeReduction: chosen.value,
    reduction,
    value,
    exempt: value === 0,
    effectiveRate: income > 0 ? value / income : 0,
  };
}
