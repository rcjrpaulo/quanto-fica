import test from 'node:test';
import assert from 'node:assert/strict';
import { overtime, nightShiftPremium, hourlyAndDailyPay, monthlyDivisor } from '../src/calc/work-hours.js';
import { monthlyFgts, accumulatedFgts, birthdayWithdrawal } from '../src/calc/fgts.js';
import { unemploymentInsurance, insuranceInstallment, insuranceInstallments } from '../src/calc/unemployment.js';
import { meiDas, meiLimit } from '../src/calc/mei.js';
import { compoundInterest, priceLoan, sacLoan, compareLoans, raise, monthlyRateFrom } from '../src/calc/finance.js';
import { simplesNacional, pjScenario, pjSide, cltSide, cltPj } from '../src/calc/cltpj.js';
import { t26, t27 } from './_tables.js';

test('overtime: 50%, 100% and DSR (paid weekly rest) by both methods', () => {
  // 2,200 ÷ 220 = R$ 10/h; 10 h at 50% = 150; 4 h at 100% = 80
  const e = { salary: 2200, divisor: 220, hours50: 10, hours100: 4, workingDays: 25, restDays: 5 };
  let r = overtime({ ...e, dsrMethod: 'days' }, t26);
  assert.equal(r.hourlyRate, 10);
  assert.equal(r.total50, 150);
  assert.equal(r.total100, 80);
  assert.equal(r.dsr, 46); // 230 ÷ 25 × 5
  assert.equal(r.total, 276);
  r = overtime({ ...e, dsrMethod: 'sixth' }, t26);
  assert.equal(r.dsr, 38.33); // 230 ÷ 6
  // divisor 210 (42 h work week): 2,100 ÷ 210 = 10
  assert.equal(overtime({ salary: 2100, hours50: 1 }, t27).hourlyRate, 10);
  assert.equal(overtime({ salary: 2100, hours50: 1 }, t27).dsrMethod, 'sixth');
});

test('night shift premium with the reduced hour', () => {
  // 70 clock h × 60/52.5 = 80 h; 80 × (10 × 20%) = 160
  const r = nightShiftPremium({ salary: 2200, divisor: 220, nightHours: 70, dsrMethod: 'sixth' }, t26);
  assert.equal(r.paidHours, 80);
  assert.equal(r.additional, 160);
  assert.equal(r.dsr, 26.67);
  assert.equal(
    nightShiftPremium({ salary: 2200, divisor: 220, nightHours: 70, reducedHour: false, dsrMethod: 'sixth' }, t26)
      .additional,
    140
  );
});

test('amount of the hour and of the day', () => {
  assert.equal(monthlyDivisor(44, t26), 220);
  assert.equal(monthlyDivisor(42, t26), 210);
  assert.equal(monthlyDivisor(40, t26), 200);
  const r = hourlyAndDailyPay({ salary: 4200, hoursPerWeek: 42, daysPerWeek: 5 }, t27);
  assert.equal(r.hourlyRate, 20);
  assert.equal(r.dailyPay, 140);
  assert.equal(r.workedDayPay, 168); // 8.4 h × 20
  assert.equal(r.overtimeHourlyRate50, 30);
});

test('FGTS: deposit, accumulated balance and birthday withdrawal', () => {
  assert.equal(monthlyFgts(3000, t26).value, 240);
  assert.equal(monthlyFgts(1621, t26, true).value, 32.42);
  // without income: 12 × 240 + (3,000 + 1,000) × 8% = 3,200
  const r = accumulatedFgts({ salary: 3000, months: 12, annualRate: 0 }, t26);
  assert.equal(r.balance, 3200);
  assert.equal(r.penalty40, 1280);
  assert.equal(r.penalty20, 640);
  assert.ok(accumulatedFgts({ salary: 3000, months: 12 }, t26).balance > 3200);
  // limits of the saque-aniversário brackets
  assert.equal(birthdayWithdrawal(500, t26).value, 250);
  assert.equal(birthdayWithdrawal(1000, t26).value, 450); // 40% + 50
  assert.equal(birthdayWithdrawal(5000, t26).value, 1650); // 30% + 150
  assert.equal(birthdayWithdrawal(10000, t26).value, 2650); // 20% + 650
  assert.equal(birthdayWithdrawal(15000, t26).value, 3400); // 15% + 1,150
  assert.equal(birthdayWithdrawal(20000, t26).value, 3900); // 10% + 1,900
  assert.equal(birthdayWithdrawal(30000, t26).value, 4400); // 5% + 2,900
});

test('unemployment insurance 2026: installment amount at the bracket limits', () => {
  assert.equal(insuranceInstallment(1621, t26).value, 1621); // 80% would give 1,296.80: the minimum applies
  assert.equal(insuranceInstallment(2026.25, t26).value, 1621); // 80% = 1,621.00
  assert.equal(insuranceInstallment(2222.17, t26).calculated, 1777.74); // 2,222.17 × 0.8
  assert.equal(insuranceInstallment(2222.17, t26).value, 1778); // rounds up
  assert.equal(insuranceInstallment(2500, t26).calculated, 1916.66); // 277.83 × 0.5 + 1,777.74
  assert.equal(insuranceInstallment(2500, t26).value, 1917);
  assert.equal(insuranceInstallment(3703.99, t26).calculated, 2518.65);
  assert.equal(insuranceInstallment(3704, t26).bracket, 3);
  assert.equal(insuranceInstallment(9000, t26).calculated, 2518.65);
  // the limit belongs to the lower bracket; one cent more already changes bracket
  assert.deepEqual(
    [2222.17, 2222.18, 3703.99].map(m => insuranceInstallment(m, t26).bracket),
    [1, 2, 2]
  );
  assert.equal(insuranceInstallment(9000, t26).value, 2519);
  assert.equal(insuranceInstallment(1000, t27).value, 1743);
});

test('unemployment insurance: number of installments per claim', () => {
  assert.equal(insuranceInstallments(11, 1, t26).eligible, false);
  assert.equal(insuranceInstallments(12, 1, t26).installments, 4);
  assert.equal(insuranceInstallments(23, 1, t26).installments, 4);
  assert.equal(insuranceInstallments(24, 1, t26).installments, 5);
  assert.equal(insuranceInstallments(8, 2, t26).installments, 0);
  assert.equal(insuranceInstallments(9, 2, t26).installments, 3);
  assert.equal(insuranceInstallments(12, 2, t26).installments, 4);
  assert.equal(insuranceInstallments(5, 3, t26).installments, 0);
  assert.equal(insuranceInstallments(6, 3, t26).installments, 3);
  assert.equal(insuranceInstallments(24, 3, t26).installments, 5);
  const r = unemploymentInsurance({ salaries: [3000, 3000, 3000], months: 30, claimNumber: 1 }, t26);
  assert.equal(r.average, 3000);
  assert.equal(r.value, 2167); // 388.915 + 1,777.74 = 2,166.66 -> 2,167
  assert.equal(r.total, 10835);
  assert.equal(unemploymentInsurance({ salaries: [2000, 0, 3000], months: 12, claimNumber: 1 }, t26).average, 2500);
});

test('MEI: DAS of 2026 and 2027 and revenue limit', () => {
  assert.equal(meiDas({ activity: 'commerce' }, t26).total, 82.05);
  assert.equal(meiDas({ activity: 'services' }, t26).total, 86.05);
  assert.equal(meiDas({ activity: 'both' }, t26).total, 87.05);
  assert.equal(meiDas({ activity: 'services', trucker: true }, t26).total, 199.52);
  assert.equal(meiDas({ activity: 'services' }, t26).annual, 1032.6);
  const s27 = meiDas({ activity: 'services' }, t27);
  assert.equal(s27.inss, 87.15);
  assert.equal(s27.total, 92.15);
  assert.equal(s27.totalWithCbsIbs, 93.15);
  assert.equal(s27.annual, 1115.8); // 2 × 92.15 + 10 × 93.15
  assert.equal(meiDas({ activity: 'commerce' }, t27).total, 88.15);
  // limit
  assert.equal(meiLimit({}, t26).limit, 81000);
  assert.equal(meiLimit({ openingMonth: 7 }, t26).limit, 40500); // 6 × 6,750
  assert.equal(meiLimit({}, t27).limit, 110000);
  assert.equal(meiLimit({ openingMonth: 12 }, t27).limit, 9166.67);
  assert.equal(meiLimit({ billed: 90000 }, t26).status, 'within-tolerance');
  assert.equal(meiLimit({ billed: 97200 }, t26).status, 'within-tolerance');
  assert.equal(meiLimit({ billed: 97200.01 }, t26).status, 'above-tolerance');
  assert.equal(meiLimit({ billed: 60000 }, t26).remaining, 21000);
  assert.equal(meiLimit({ trucker: true }, t26).limit, 251600);
});

test('compound interest', () => {
  // 1,000 × 1.01^12 = 1,126.83; contributions: 100 × 12.6825 = 1,268.25
  const r = compoundInterest({ initial: 1000, contribution: 100, interestRate: 0.01, ratePeriod: 'month', months: 12 });
  assert.equal(r.finalAmount, 2395.08);
  assert.equal(r.invested, 2200);
  assert.equal(r.interest, 195.08);
  assert.equal(
    compoundInterest({ initial: 1000, contribution: 0, interestRate: 0.12, ratePeriod: 'year', months: 12 })
      .finalAmount,
    1120
  );
  assert.ok(Math.abs(monthlyRateFrom(0.12, 'year') - 0.00948879) < 1e-7);
  assert.equal(
    compoundInterest({ initial: 500, contribution: 100, interestRate: 0, ratePeriod: 'month', months: 10 }).finalAmount,
    1500
  );
});

test('Price x SAC loan', () => {
  const e = { value: 100000, interestRate: 0.01, ratePeriod: 'month', months: 12 };
  const p = priceLoan(e);
  assert.equal(p.firstInstallment, 8884.88);
  assert.equal(p.rows.at(-1).balance, 0);
  assert.equal(p.rows[0].interest, 1000);
  const s = sacLoan(e);
  assert.equal(s.firstInstallment, 9333.33);
  assert.equal(s.lastInstallment, 8416.67);
  assert.equal(s.totalInterest, 6500);
  assert.equal(s.rows.at(-1).balance, 0);
  const c = compareLoans(e);
  assert.ok(c.sacSavings > 0);
  assert.equal(priceLoan({ value: 1200, interestRate: 0, months: 12 }).firstInstallment, 100);
});

test('salary raise', () => {
  assert.equal(raise({ current: 3000, percentage: 0.05 }).newSalary, 3150);
  const r = raise({ current: 1621, newSalary: 1743 });
  assert.ok(Math.abs(r.percentage - 0.0752622) < 1e-6); // minimum wage raise from 2026 to 2027
  assert.equal(r.difference, 122);
});

test('Simples Nacional: effective rate', () => {
  assert.equal(simplesNacional(180000, 'III', t26).effectiveRate, 0.06);
  // 240,000 in Annex III: (240,000 × 11.2% − 9,360) ÷ 240,000 = 7.3%
  assert.ok(Math.abs(simplesNacional(240000, 'III', t26).effectiveRate - 0.073) < 1e-9);
  // 240,000 in Annex V: (240,000 × 18% − 4,500) ÷ 240,000 = 16.125%
  assert.ok(Math.abs(simplesNacional(240000, 'V', t26).effectiveRate - 0.16125) < 1e-9);
  assert.equal(simplesNacional(5000000, 'III', t26).aboveLimit, true);
  assert.equal(simplesNacional(4000000, 'III', t27).nominalRate, 0.329);
});

test('CLT x PJ: scenarios of the PJ side', () => {
  // 12,000/month, factor R: pró-labore 3,360.01 (28%), Annex III 6% -> DAS 720
  const pj = pjSide({ revenue: 12000, activity: 'factor-r', accountant: 350 }, t26);
  assert.equal(pj.best.strategy, 'factor-r');
  assert.equal(pj.best.annex, 'III');
  assert.equal(pj.best.monthlyDas, 720);
  assert.equal(pj.best.proLaboreInss, 369.6); // 11% of 3,360.01
  assert.equal(pj.alternatives.length, 2);
  assert.equal(pj.alternatives[1].annex, 'V');
  assert.equal(pj.alternatives[1].monthlyDas, 1860);
  // low given pró-labore -> Annex V
  assert.equal(pjSide({ revenue: 12000, activity: 'factor-r', proLabore: 2000 }, t26).best.annex, 'V');
  assert.equal(pjSide({ revenue: 12000, activity: 'factor-r', proLabore: 3400 }, t26).best.annex, 'III');
  // annual net: 12 × (3,360.01 − 369.60 − 0) + (144,000 − 8,640 − 40,320.12 − 4,200) = 126,724.80
  assert.equal(pj.best.annualNet, 126724.8);
  // dividends above 50 thousand/month: 10%
  const large = pjScenario({ revenue: 100000, annex: 'III', proLabore: 28000 }, t26);
  assert.ok(large.dividendTax > 0);
  assert.equal(large.dividendTax, Math.round(large.annualProfit * 0.1 * 100) / 100);
});

test('CLT x PJ: CLT package and break-even point', () => {
  const clt = cltSide({ salary: 3000, benefits: 500 }, t26);
  // 36,648.20 net + 3,200 of FGTS + 6,000 of benefits
  assert.equal(clt.annualPackage, 45848.2);
  const r = cltPj({ salary: 8000, benefits: 1000, revenue: 12000, activity: 'factor-r', accountant: 350 }, t26);
  assert.equal(r.winner, 'pj');
  assert.ok(r.equivalentRevenue > 8000 && r.equivalentRevenue < 12000);
  // at the break-even revenue the PJ net ties with the CLT package (tolerance of R$ 20/year)
  const eq = pjSide({ revenue: r.equivalentRevenue, activity: 'factor-r', accountant: 350 }, t26).best.annualNet;
  assert.ok(Math.abs(eq - r.clt.annualPackage) < 20, `${eq} x ${r.clt.annualPackage}`);
});
