import { roundTo, nonNegative } from './util.js';

/** Monthly FGTS deposit (paid by the company, it does not come out of the salary). */
export function monthlyFgts(salary, t, apprentice = false) {
  const rate = apprentice ? t.fgts.apprenticeRate : t.fgts.rate;
  return { rate, value: roundTo(nonNegative(salary) * rate) };
}

/** Saque-aniversário (birthday withdrawal): rate over the balance + additional amount, according to the bracket. */
export function birthdayWithdrawal(balance, t) {
  const s = nonNegative(balance);
  const brackets = t.fgts.birthdayWithdrawal;
  const f = brackets.find(x => x.upTo === null || s <= x.upTo) || brackets[brackets.length - 1];
  return {
    balance: roundTo(s),
    rate: f.rate,
    additional: f.additional,
    value: roundTo(Math.min(s, s * f.rate + f.additional)),
  };
}

/**
 * Estimate of the accumulated balance: deposit every month, extra deposit over the 13th and the vacation 1/3 every
 * 12 months, and monthly income equivalent to the given annual rate (default: the fixed FGTS interest).
 * It is an estimate: the real balance depends on each month's salary, on the TR and on the profit distribution.
 */
export function accumulatedFgts(e, t) {
  const salary = nonNegative(e.salary);
  const months = Math.min(600, Math.floor(nonNegative(e.months)));
  const initialBalance = nonNegative(e.initialBalance);
  const annualRate =
    e.annualRate !== undefined && e.annualRate !== '' && e.annualRate !== null
      ? nonNegative(e.annualRate)
      : t.fgts.annualInterest;
  const rate = e.apprentice ? t.fgts.apprenticeRate : t.fgts.rate;
  const monthlyRate = (1 + annualRate) ** (1 / 12) - 1;
  const deposit = salary * rate;
  const annualExtra =
    e.includeThirteenthAndVacation === false ? 0 : (salary + salary / t.labor.vacationThirdDivisor) * rate;
  let balance = initialBalance;
  let deposited = 0;
  let income = 0;
  const years = [];
  for (let m = 1; m <= months; m++) {
    const interest = balance * monthlyRate;
    income += interest;
    balance += interest + deposit;
    deposited += deposit;
    if (m % 12 === 0) {
      balance += annualExtra;
      deposited += annualExtra;
      years.push({ year: m / 12, deposited: roundTo(deposited), income: roundTo(income), balance: roundTo(balance) });
    }
  }
  const finalBalance = roundTo(balance);
  return {
    salary: roundTo(salary),
    months,
    rate,
    monthlyDeposit: roundTo(deposit),
    annualExtra: roundTo(annualExtra),
    annualRate,
    initialBalance: roundTo(initialBalance),
    deposited: roundTo(deposited),
    income: roundTo(income),
    balance: finalBalance,
    penalty40: roundTo(finalBalance * t.fgts.noCausePenalty),
    penalty20: roundTo(finalBalance * t.fgts.agreementPenalty),
    agreementWithdrawal: roundTo(finalBalance * t.fgts.agreementWithdrawal),
    birthdayWithdrawal: birthdayWithdrawal(finalBalance, t),
    years,
  };
}
