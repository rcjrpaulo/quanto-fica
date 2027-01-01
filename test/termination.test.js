import test from 'node:test';
import assert from 'node:assert/strict';
import {
  termination,
  noticePeriodDays,
  countThirteenthTwelfths,
  countVacationTwelfths,
  finalMonthDays,
  yearsOfService,
  allowedNotices,
} from '../src/calc/termination.js';
import { parseDate } from '../src/calc/dates.js';
import { t26 } from './_tables.js';

const d = parseDate;
const value = (r, key) =>
  (r.earnings.find(v => v.key === key) || r.deductions.find(v => v.key === key) || { value: 0 }).value;

test('proportional notice period (Law 12,506): 30 days + 3 per full year, up to 90', () => {
  assert.equal(noticePeriodDays(0, t26), 30);
  assert.equal(noticePeriodDays(1, t26), 33);
  assert.equal(noticePeriodDays(2, t26), 36);
  assert.equal(noticePeriodDays(10, t26), 60);
  assert.equal(noticePeriodDays(20, t26), 90);
  assert.equal(noticePeriodDays(35, t26), 90);
});

test('years of service count the last day worked', () => {
  assert.equal(yearsOfService(d('2025-07-01'), d('2026-06-29')), 0);
  assert.equal(yearsOfService(d('2025-07-01'), d('2026-06-30')), 1);
  assert.equal(yearsOfService(d('2016-07-01'), d('2026-06-30')), 10);
});

test('13th salary twelfths: a month counts with 15 days or more', () => {
  assert.equal(countThirteenthTwelfths(d('2026-01-01'), d('2026-06-14'), t26), 5);
  assert.equal(countThirteenthTwelfths(d('2026-01-01'), d('2026-06-15'), t26), 6);
  assert.equal(countThirteenthTwelfths(d('2026-01-17'), d('2026-12-31'), t26), 12); // 15 days in January
  assert.equal(countThirteenthTwelfths(d('2026-01-18'), d('2026-12-31'), t26), 11); // 14 days in January
  assert.equal(countThirteenthTwelfths(d('2026-02-14'), d('2026-02-28'), t26), 1); // 15 days in February
  assert.equal(countThirteenthTwelfths(d('2026-01-01'), d('2027-01-20'), t26), 13); // projection that crosses the year
});

test('proportional vacation twelfths: months of the accrual period, a fraction counts from 15 days on', () => {
  assert.equal(countVacationTwelfths(d('2023-03-10'), d('2026-09-25'), t26).twelfths, 7); // 6 months + 16 days
  assert.equal(countVacationTwelfths(d('2023-03-10'), d('2026-09-23'), t26).twelfths, 6); // 6 months + 14 days
  assert.equal(countVacationTwelfths(d('2023-03-10'), d('2026-09-24'), t26).twelfths, 7); // 6 months + 15 days
  const exact = countVacationTwelfths(d('2024-07-01'), d('2026-06-30'), t26); // exactly 2 years
  assert.equal(exact.twelfths, 0);
  assert.equal(exact.fullPeriods, 2);
  assert.equal(countVacationTwelfths(d('2026-01-01'), d('2026-01-10'), t26).twelfths, 0);
});

test('days of the final salary (30-day commercial month)', () => {
  assert.equal(finalMonthDays(d('2020-01-01'), d('2026-09-25')), 25);
  assert.equal(finalMonthDays(d('2020-01-01'), d('2026-10-31')), 30);
  assert.equal(finalMonthDays(d('2020-01-01'), d('2026-02-28')), 30);
  assert.equal(finalMonthDays(d('2026-09-10'), d('2026-09-25')), 16);
});

const base = { salary: 3000, hireDate: '2023-03-10', exitDate: '2026-09-25', fgtsBalance: 10000 };

test('without cause with paid notice (full calculation by hand)', () => {
  const r = termination({ ...base, type: 'without-cause', notice: 'paid' }, t26);
  assert.equal(r.service.years, 3);
  assert.equal(r.noticePeriod.days, 39);
  assert.equal(r.dates.projected, '2026-11-03');
  assert.equal(value(r, 'finalSalary'), 2500); // 25 days × 100
  assert.equal(value(r, 'notice'), 3900); // 39 days × 100
  assert.equal(value(r, 'thirteenth'), 2250); // 9/12
  assert.equal(value(r, 'thirteenthOnNotice'), 250); // October comes in through the projection
  assert.equal(value(r, 'proportionalVacation'), 2333.33); // 7/12 + 1/3
  assert.equal(value(r, 'vacationOnNotice'), 333.33); // 1/12 + 1/3
  assert.equal(r.totalEarnings, 11566.66);
  assert.equal(value(r, 'finalSalaryInss'), 200.69); // 121.575 + 879 × 9%
  assert.equal(value(r, 'thirteenthInss'), 200.69); // over 2,500 of 13th
  assert.equal(value(r, 'finalSalaryIrrf'), 0);
  assert.equal(value(r, 'thirteenthIrrf'), 0);
  assert.equal(r.net, 11165.28);
  // FGTS: 8% × (2,500 + 3,900 + 2,500) = 712; penalty 40% × 10,712 = 4,284.80
  assert.equal(r.fgts.terminationDeposit, 712);
  assert.equal(r.fgts.penalty, 4284.8);
  assert.equal(r.fgts.totalWithdrawal, 14996.8);
  assert.equal(r.unemploymentInsurance, true);
  assert.equal(r.grandTotal, 26162.08);
});

test('resignation with notice not served', () => {
  const r = termination({ ...base, type: 'resignation', notice: 'not-served' }, t26);
  assert.equal(r.totalEarnings, 7083.33); // 2,500 + 2,250 + 2,333.33
  assert.equal(value(r, 'thirteenthInss'), 178.19); // over 2,250: 121.575 + 629 × 9%
  assert.equal(value(r, 'noticeDeduction'), 3000);
  assert.equal(r.net, 3704.45);
  assert.equal(r.fgts.penalty, 0);
  assert.equal(r.fgts.totalWithdrawal, 0);
  assert.equal(r.unemploymentInsurance, false);
  // notice waived: without the deduction
  assert.equal(termination({ ...base, type: 'resignation', notice: 'waived' }, t26).net, 6704.45);
});

test('with cause: only the final salary and accrued vacation', () => {
  let r = termination({ ...base, type: 'with-cause' }, t26);
  assert.equal(r.totalEarnings, 2500);
  assert.equal(r.net, 2299.31);
  assert.equal(r.fgts.totalWithdrawal, 0);
  r = termination({ ...base, type: 'with-cause', accruedVacationRegular: 1 }, t26);
  assert.equal(value(r, 'accruedVacation'), 4000);
  assert.equal(r.net, 6299.31); // paid-out vacation has neither INSS nor income tax
});

test('art. 484-A agreement: half of the notice, 20% penalty, 80% withdrawal', () => {
  const r = termination({ ...base, type: 'agreement', notice: 'paid' }, t26);
  assert.equal(r.noticePeriod.paidDays, 19.5);
  assert.equal(value(r, 'notice'), 1950);
  assert.equal(r.dates.projected, '2026-10-14');
  assert.equal(value(r, 'thirteenthOnNotice'), 0); // 14 days in October do not make a twelfth
  assert.equal(r.totalEarnings, 9033.33);
  assert.equal(r.net, 8654.45);
  assert.equal(r.fgts.terminationDeposit, 536);
  assert.equal(r.fgts.penalty, 2107.2); // 20% × 10,536
  assert.equal(r.fgts.balanceWithdrawal, 8428.8); // 80% × 10,536
  assert.equal(r.unemploymentInsurance, false);
});

test('end of a probationary contract: no notice and no penalty', () => {
  const r = termination({ salary: 2000, hireDate: '2026-03-02', exitDate: '2026-05-30', type: 'contract-end' }, t26);
  // final salary 30 days (2,000); 13th: Mar (30), Apr, May -> 3/12 = 500; vacation 2 months + 29 days -> 3/12 + 1/3 = 666.67
  assert.equal(value(r, 'finalSalary'), 2000);
  assert.equal(value(r, 'thirteenth'), 500);
  assert.equal(value(r, 'proportionalVacation'), 666.67);
  assert.equal(value(r, 'notice'), 0);
  assert.equal(r.fgts.penalty, 0);
  assert.equal(r.fgts.withdrawalRate, 1);
  assert.equal(r.fgts.estimated, true);
});

test('fixed-term contract ended early by the company: half of the remaining days and 40% penalty', () => {
  const r = termination(
    {
      salary: 3000,
      hireDate: '2026-03-02',
      exitDate: '2026-04-15',
      type: 'early-by-employer',
      remainingDays: 45,
      fgtsBalance: 240,
    },
    t26
  );
  assert.equal(value(r, 'art479'), 2250); // 45 × 100 ÷ 2
  assert.equal(r.fgts.penaltyRate, 0.4);
});

test('accrued vacation in double, 13th salary advance and income tax on a high final salary', () => {
  const r = termination(
    {
      salary: 12000,
      hireDate: '2020-01-01',
      exitDate: '2026-06-30',
      type: 'without-cause',
      notice: 'worked',
      accruedVacationRegular: 1,
      accruedVacationDouble: 1,
      thirteenthAdvance: 1000,
      fgtsBalance: 50000,
    },
    t26
  );
  assert.equal(value(r, 'finalSalary'), 12000);
  assert.equal(value(r, 'notice'), 0); // worked: it is already in the final salary
  assert.equal(value(r, 'accruedVacation'), 16000);
  assert.equal(value(r, 'accruedVacationDouble'), 32000);
  assert.equal(value(r, 'thirteenth'), 6000);
  assert.equal(value(r, 'proportionalVacation'), 8000); // 6/12 + 1/3
  assert.equal(value(r, 'finalSalaryInss'), 988.09);
  // income tax on the final salary: base 12,000 − 988.09 = 11,011.91 -> 2,119.55
  assert.equal(value(r, 'finalSalaryIrrf'), 2119.55);
  // 13th of 6,000: INSS 641.51; income tax 385.10
  assert.equal(value(r, 'thirteenthInss'), 641.51);
  assert.equal(value(r, 'thirteenthIrrf'), 385.1);
  assert.equal(value(r, 'thirteenthAdvance'), 1000);
});

test('invalid inputs and impossible combinations', () => {
  assert.ok(termination({ salary: 3000, hireDate: '2026-05-01', exitDate: '2026-04-01' }, t26).error);
  assert.ok(termination({ salary: 3000, hireDate: '', exitDate: '2026-04-01' }, t26).error);
  assert.ok(termination({ salary: 0, hireDate: '2025-01-01', exitDate: '2026-04-01' }, t26).error);
  // a resignation has no notice paid by the company: falls back to the default (worked)
  assert.equal(termination({ ...base, type: 'resignation', notice: 'paid' }, t26).notice, 'worked');
  assert.deepEqual(allowedNotices('with-cause'), ['none']);
});

test('final salary: "1 dia trabalhado" in the singular and "25 dias trabalhados" in the plural', () => {
  const detail = exitDate =>
    JSON.stringify(
      termination({ ...base, type: 'without-cause', notice: 'paid', exitDate }, t26).earnings.find(
        v => v.key === 'finalSalary'
      )
    );
  assert.match(detail('2026-09-01'), /1 dia trabalhado no mês/);
  assert.match(detail('2026-09-25'), /25 dias trabalhados no mês/);
});
