import { roundTo, nonNegative } from './util.js';
import { employeeInss } from './inss.js';
import { monthlyIrrf } from './irrf.js';

/** Monthly net salary: gross − INSS − IRRF − alimony − other deductions. */
export function netSalary(e, t) {
  const gross = nonNegative(e.gross);
  const alimony = nonNegative(e.alimony);
  const otherPayrollDeductions = nonNegative(e.otherPayrollDeductions);
  const inss = employeeInss(gross, t);
  const irrf = monthlyIrrf(
    { income: gross, inss: inss.value, dependents: e.dependents, alimony, otherTaxDeductions: e.otherTaxDeductions },
    t
  );
  const totalDeductions = roundTo(inss.value + irrf.value + alimony + otherPayrollDeductions);
  const net = roundTo(gross - totalDeductions);
  return {
    year: t.year,
    gross: roundTo(gross),
    inss,
    irrf,
    alimony: roundTo(alimony),
    otherPayrollDeductions: roundTo(otherPayrollDeductions),
    totalDeductions,
    net,
    taxDeductions: roundTo(inss.value + irrf.value),
    effectiveRate: gross > 0 ? (inss.value + irrf.value) / gross : 0,
    fgts: roundTo(gross * t.fgts.rate),
  };
}

/** Reverse path: which gross salary gives the desired net one (bisection search and adjustment by cents). */
export function grossFromNet(e, t) {
  const target = nonNegative(e.net);
  const netOf = b => netSalary({ ...e, gross: b }, t).net;
  if (target <= 0) return { target: 0, gross: 0, detail: netSalary({ ...e, gross: 0 }, t), exact: true };
  let lo = target;
  let hi = target * 2 + 1000;
  let guard = 0;
  while (netOf(hi) < target && guard++ < 40) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const middle = (lo + hi) / 2;
    if (netOf(middle) < target) lo = middle;
    else hi = middle;
  }
  let gross = roundTo(hi);
  guard = 0;
  while (gross > 0.01 && netOf(roundTo(gross - 0.01)) >= target && guard++ < 500) gross = roundTo(gross - 0.01);
  guard = 0;
  while (netOf(gross) < target && guard++ < 500) gross = roundTo(gross + 0.01);
  const detail = netSalary({ ...e, gross }, t);
  return {
    target: roundTo(target),
    gross,
    detail,
    exact: detail.net === roundTo(target),
    difference: roundTo(detail.net - target),
  };
}

/**
 * Approximate monthly cost of the employee for the company, already with the 13th and vacation provisions.
 * "general": company outside the Simples (employer INSS + RAT + third parties). "simples": without the employer part,
 * which in Annexes I, II, III and V is already included in the DAS.
 */
export function employerCost(gross, t, regime = 'general') {
  const b = nonNegative(gross);
  const employer = t.employer;
  const thirteenthProvision = b / 12;
  const vacationProvision = (b / 12) * (1 + 1 / t.labor.vacationThirdDivisor);
  const payrollBase = b + thirteenthProvision + vacationProvision;
  const fgts = payrollBase * t.fgts.rate;
  const employerRate = regime === 'general' ? employer.employerInss + employer.rat + employer.thirdParties : 0;
  const employerCharges = payrollBase * employerRate;
  const total = b + thirteenthProvision + vacationProvision + fgts + employerCharges;
  return {
    regime,
    salary: roundTo(b),
    thirteenthProvision: roundTo(thirteenthProvision),
    vacationProvision: roundTo(vacationProvision),
    fgts: roundTo(fgts),
    employerRate,
    employerCharges: roundTo(employerCharges),
    total: roundTo(total),
    factor: b > 0 ? total / b : 0,
  };
}
