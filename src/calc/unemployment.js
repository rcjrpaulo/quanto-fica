import { roundTo, nonNegative } from './util.js';

/** Amount of the unemployment insurance installment by the year's table, from the salary average. */
export function insuranceInstallment(average, t) {
  const sd = t.unemploymentInsurance;
  const m = nonNegative(average);
  let value;
  let bracket;
  const [f1, f2] = sd.brackets;
  if (m <= f1.upTo) {
    value = m * f1.factor;
    bracket = 1;
  } else if (m <= f2.upTo) {
    value = (m - f1.upTo) * f2.factor + f2.add;
    bracket = 2;
  } else {
    value = sd.maximum;
    bracket = 3;
  }
  let floored = false;
  if (value < sd.minimum) {
    value = sd.minimum;
    floored = true;
  }
  value = Math.min(value, sd.maximum);
  const calculated = roundTo(value);
  // the law tells us to round up to the next whole unit when there are cents
  const paid = sd.roundUp ? Math.ceil(calculated - 1e-9) : calculated;
  return { average: roundTo(m), bracket, calculated, value: paid, floored, ceiling: bracket === 3 };
}

/** Number of installments according to the claim (1st, 2nd, 3rd or later) and the months worked. */
export function insuranceInstallments(months, claimNumber, t) {
  const rules =
    t.unemploymentInsurance.installments[String(Math.min(3, Math.max(1, Math.floor(nonNegative(claimNumber)) || 1)))];
  const m = Math.floor(nonNegative(months));
  let installments = 0;
  for (const r of rules) if (m >= r.minMonths) installments = r.installments;
  return { installments, waitingMonths: rules[0].minMonths, eligible: installments > 0 };
}

/**
 * Unemployment insurance of formal workers dismissed without cause.
 * salaries: last salaries before the dismissal (up to 3); uses the average of the ones given.
 */
export function unemploymentInsurance(e, t) {
  const salaries = (e.salaries || []).map(nonNegative).filter(v => v > 0);
  const average = salaries.length ? salaries.reduce((s, v) => s + v, 0) / salaries.length : 0;
  const claimNumber = Math.min(3, Math.max(1, Math.floor(nonNegative(e.claimNumber)) || 1));
  const p = insuranceInstallments(e.months, claimNumber, t);
  const installment = insuranceInstallment(average, t);
  return {
    year: t.year,
    salaries,
    average: roundTo(average),
    claimNumber,
    months: Math.floor(nonNegative(e.months)),
    ...p,
    installment,
    value: installment.value,
    total: roundTo(installment.value * p.installments),
  };
}
