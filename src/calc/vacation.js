import { roundTo, nonNegative } from './util.js';
import { employeeInss } from './inss.js';
import { monthlyIrrf } from './irrf.js';
import { netSalary } from './salary.js';
import { thirteenthSalary } from './thirteenth.js';

/**
 * Vacation receipt: days of rest + the constitutional 1/3, abono pecuniário (sold days, exempt from
 * INSS and income tax), advance of the 1st installment of the 13th (optional) and INSS and IRRF deductions,
 * calculated separately from the salary.
 */
export function vacation(e, t) {
  const salary = nonNegative(e.salary);
  const average = nonNegative(e.variablePayAverage);
  const base = salary + average;
  const tr = t.labor;
  let days =
    e.days === undefined || e.days === null || e.days === '' ? tr.vacationDays : Math.floor(nonNegative(e.days));
  days = Math.min(tr.vacationDays, Math.max(0, days));
  const maxSoldDays = Math.floor(tr.vacationDays / tr.soldDaysDivisor);
  const soldDays = Math.min(maxSoldDays, Math.max(0, Math.floor(nonNegative(e.soldDays))));
  if (days + soldDays > tr.vacationDays) days = tr.vacationDays - soldDays;
  const alimony = nonNegative(e.alimony);

  const vacationAmount = roundTo((base / 30) * days);
  const third = roundTo(vacationAmount / tr.vacationThirdDivisor);
  const cashOut = roundTo((base / 30) * soldDays);
  const cashOutThird = roundTo(cashOut / tr.vacationThirdDivisor);
  const thirteenthAdvance = e.advanceThirteenth ? roundTo(salary / 2) : 0;

  const taxable = roundTo(vacationAmount + third);
  const inss = employeeInss(taxable, t);
  const rules = t.irrf.rules || {};
  const irrf = monthlyIrrf(
    {
      income: taxable,
      inss: inss.value,
      dependents: e.dependents,
      alimony,
      allowSimplified: rules.simplifiedOnVacation !== false,
      applyReduction: rules.reductionOnVacation !== false,
    },
    t
  );
  const gross = roundTo(vacationAmount + third + cashOut + cashOutThird + thirteenthAdvance);
  const totalDeductions = roundTo(inss.value + irrf.value + alimony);
  return {
    year: t.year,
    salary: roundTo(salary),
    average: roundTo(average),
    base: roundTo(base),
    days,
    soldDays,
    vacationAmount,
    third,
    cashOut,
    cashOutThird,
    thirteenthAdvance,
    taxable,
    inss,
    irrf,
    alimony: roundTo(alimony),
    gross,
    totalDeductions,
    net: roundTo(gross - totalDeductions),
  };
}

/**
 * Annual view of a CLT employee who works the whole year: 11 months of salary, 1 month of vacation with 1/3 and the 13th.
 * It is a simplification (30 days of vacation taken all at once, with no sold days).
 */
export function annualClt(e, t) {
  const gross = nonNegative(e.gross);
  const monthly = netSalary(e, t);
  const vacationPay = vacation({ salary: gross, days: t.labor.vacationDays, dependents: e.dependents }, t);
  const thirteenthPay = thirteenthSalary({ salary: gross, months: 12, dependents: e.dependents }, t);
  const annualGross = roundTo(gross * 11 + vacationPay.gross + thirteenthPay.gross);
  const annualNet = roundTo(monthly.net * 11 + vacationPay.net + thirteenthPay.net);
  const annualInss = roundTo(monthly.inss.value * 11 + vacationPay.inss.value + thirteenthPay.inss.value);
  const annualIrrf = roundTo(monthly.irrf.value * 11 + vacationPay.irrf.value + thirteenthPay.irrf.value);
  const annualFgts = roundTo(annualGross * t.fgts.rate);
  return {
    monthly,
    vacation: vacationPay,
    thirteenth: thirteenthPay,
    annualGross,
    annualNet,
    annualInss,
    annualIrrf,
    annualFgts,
    averageMonthlyNet: roundTo(annualNet / 12),
    annualEffectiveRate: annualGross > 0 ? (annualInss + annualIrrf) / annualGross : 0,
  };
}
