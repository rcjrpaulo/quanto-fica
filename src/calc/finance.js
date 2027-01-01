import { roundTo, nonNegative } from './util.js';

/** Converts an effective annual rate into its monthly equivalent. */
export function monthlyRateFrom(interestRate, period) {
  const x = nonNegative(interestRate);
  return period === 'year' ? (1 + x) ** (1 / 12) - 1 : x;
}

/** Compound interest with a contribution at the end of each month. Rate as a fraction (0.01 = 1%). */
export function compoundInterest(e) {
  const initial = nonNegative(e.initial);
  const contribution = nonNegative(e.contribution);
  const months = Math.min(1200, Math.floor(nonNegative(e.months)));
  const monthlyRate = monthlyRateFrom(e.interestRate, e.ratePeriod);
  let balance = initial;
  let invested = initial;
  const years = [];
  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + monthlyRate) + contribution;
    invested += contribution;
    if (m % 12 === 0 || m === months)
      years.push({
        month: m,
        invested: roundTo(invested),
        interest: roundTo(balance - invested),
        balance: roundTo(balance),
      });
  }
  return {
    initial: roundTo(initial),
    contribution: roundTo(contribution),
    months,
    monthlyRate,
    annualRate: (1 + monthlyRate) ** 12 - 1,
    invested: roundTo(invested),
    finalAmount: roundTo(balance),
    interest: roundTo(balance - invested),
    years,
  };
}

/** Price table: equal installments. */
export function priceLoan(e) {
  const value = nonNegative(e.value);
  const n = Math.min(600, Math.max(1, Math.floor(nonNegative(e.months))));
  const i = monthlyRateFrom(e.interestRate, e.ratePeriod);
  const installment = i > 0 ? (value * i) / (1 - (1 + i) ** -n) : value / n;
  let balance = value;
  let totalInterest = 0;
  const rows = [];
  for (let k = 1; k <= n; k++) {
    const interest = balance * i;
    const principal = k === n ? balance : installment - interest;
    balance = Math.max(0, balance - principal);
    totalInterest += interest;
    rows.push({
      n: k,
      installment: roundTo(principal + interest),
      interest: roundTo(interest),
      principal: roundTo(principal),
      balance: roundTo(balance),
    });
  }
  return {
    system: 'price',
    value: roundTo(value),
    months: n,
    monthlyRate: i,
    firstInstallment: rows[0].installment,
    lastInstallment: rows[n - 1].installment,
    totalInterest: roundTo(totalInterest),
    totalPaid: roundTo(value + totalInterest),
    rows,
  };
}

/** SAC: constant principal, decreasing installments. */
export function sacLoan(e) {
  const value = nonNegative(e.value);
  const n = Math.min(600, Math.max(1, Math.floor(nonNegative(e.months))));
  const i = monthlyRateFrom(e.interestRate, e.ratePeriod);
  const principal = value / n;
  let balance = value;
  let totalInterest = 0;
  const rows = [];
  for (let k = 1; k <= n; k++) {
    const interest = balance * i;
    balance = Math.max(0, balance - principal);
    totalInterest += interest;
    rows.push({
      n: k,
      installment: roundTo(principal + interest),
      interest: roundTo(interest),
      principal: roundTo(principal),
      balance: roundTo(balance),
    });
  }
  return {
    system: 'sac',
    value: roundTo(value),
    months: n,
    monthlyRate: i,
    firstInstallment: rows[0].installment,
    lastInstallment: rows[n - 1].installment,
    totalInterest: roundTo(totalInterest),
    totalPaid: roundTo(value + totalInterest),
    rows,
  };
}

export function compareLoans(e) {
  const price = priceLoan(e);
  const sac = sacLoan(e);
  return {
    price,
    sac,
    sacSavings: roundTo(price.totalInterest - sac.totalInterest),
    firstInstallmentDifference: roundTo(sac.firstInstallment - price.firstInstallment),
  };
}

/** Raise: new salary from a percentage (fraction), or the percentage from two amounts. */
export function raise(e) {
  const current = nonNegative(e.current);
  const hasNewSalary =
    e.newSalary !== undefined && e.newSalary !== null && e.newSalary !== '' && nonNegative(e.newSalary) > 0;
  if (hasNewSalary) {
    const newSalary = nonNegative(e.newSalary);
    return {
      mode: 'percentage',
      current: roundTo(current),
      newSalary: roundTo(newSalary),
      difference: roundTo(newSalary - current),
      percentage: current > 0 ? newSalary / current - 1 : 0,
    };
  }
  const percentage = Number(e.percentage) || 0;
  const newSalary = roundTo(current * (1 + percentage));
  return { mode: 'amount', current: roundTo(current), newSalary, difference: roundTo(newSalary - current), percentage };
}
