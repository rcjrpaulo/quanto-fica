import { roundTo, nonNegative } from './util.js';
import { employeeInss } from './inss.js';
import { monthlyIrrf } from './irrf.js';

/**
 * 13th salary. The 1st installment (by November 30) is half of the amount, without deductions.
 * The 2nd one (by December 20) is the full amount minus INSS, IRRF and the 1st installment.
 * INSS and IRRF on the 13th are calculated separately from the month's salary.
 */
export function thirteenthSalary(e, t) {
  const salary = nonNegative(e.salary);
  const average = nonNegative(e.variablePayAverage);
  const months = Math.min(
    12,
    Math.max(0, Math.floor(e.months === undefined || e.months === null || e.months === '' ? 12 : nonNegative(e.months)))
  );
  const alimony = nonNegative(e.alimony);
  const base = salary + average;
  const gross = roundTo((base * months) / 12);
  const firstInstallment = roundTo(gross / 2);
  const inss = employeeInss(gross, t);
  const rules = t.irrf.rules || {};
  const irrf = monthlyIrrf(
    {
      income: gross,
      inss: inss.value,
      dependents: e.dependents,
      alimony,
      allowSimplified: rules.simplifiedOnThirteenth !== false,
      applyReduction: rules.reductionOnThirteenth !== false,
    },
    t
  );
  const secondInstallment = roundTo(gross - firstInstallment - inss.value - irrf.value - alimony);
  const net = roundTo(firstInstallment + secondInstallment);
  return {
    year: t.year,
    salary: roundTo(salary),
    average: roundTo(average),
    base: roundTo(base),
    months,
    gross,
    firstInstallment,
    inss,
    irrf,
    alimony: roundTo(alimony),
    secondInstallment,
    net,
    totalDeductions: roundTo(inss.value + irrf.value + alimony),
  };
}
