// Less common calculation branches. All the expected values were worked out by hand, from the rule and from the
// 2026 table (published) or the frozen copy of 2027 (see _tables.js); the calculation is in each comment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { roundTo, num, brl, shortBrl, pct, parseNumber, nonNegative } from '../src/calc/util.js';
import { parseDate, iso, formatDate, fullYears, fullMonths, todayInBrazil } from '../src/calc/dates.js';
import { provisionalSections, currentWorkHours } from '../src/calc/tables.js';
import { contributorInss, employeeInss } from '../src/calc/inss.js';
import { monthlyIrrf, taxFromTable, monthlyReduction } from '../src/calc/irrf.js';
import { netSalary, grossFromNet, employerCost } from '../src/calc/salary.js';
import { thirteenthSalary } from '../src/calc/thirteenth.js';
import { vacation, annualClt } from '../src/calc/vacation.js';
import { overtime, nightShiftPremium, hourlyAndDailyPay, dsr } from '../src/calc/work-hours.js';
import { accumulatedFgts, birthdayWithdrawal } from '../src/calc/fgts.js';
import { unemploymentInsurance, insuranceInstallment, insuranceInstallments } from '../src/calc/unemployment.js';
import { meiDas, meiLimit } from '../src/calc/mei.js';
import { compoundInterest, priceLoan, raise } from '../src/calc/finance.js';
import { simplesNacional, pjScenario, pjSide, cltPj } from '../src/calc/cltpj.js';
import {
  termination,
  countThirteenthTwelfths,
  countVacationTwelfths,
  allowedNotices,
} from '../src/calc/termination.js';
import { t26, t27 } from './_tables.js';

/** Table with some parts replaced, for the rules that depend on what the year's table brings. */
const withParts = (t, replacements) => ({
  ...t,
  ...Object.fromEntries(Object.entries(replacements).map(([k, v]) => [k, { ...t[k], ...v }])),
});
const value = (r, key) => ([...r.earnings, ...r.deductions].find(v => v.key === key) || { value: 0 }).value;

test('numbers: invalid input becomes zero or NaN, never a made-up value', () => {
  assert.equal(roundTo(NaN), 0);
  assert.equal(roundTo(Infinity), 0);
  assert.equal(num(undefined), '0,00');
  assert.equal(num(-1234.5), '-1.234,50');
  assert.equal(num(1234.6, 0), '1.235');
  assert.equal(brl('x'), 'R$\u00a00,00');
  assert.equal(shortBrl(undefined), 'R$\u00a00');
  assert.equal(pct(null), '0%');
  assert.equal(parseNumber(12.5), 12.5);
  assert.ok(Number.isNaN(parseNumber(Infinity)));
  assert.ok(Number.isNaN(parseNumber(null)));
  assert.equal(parseNumber('-3,5'), -3.5);
  assert.equal(nonNegative(-10), 0);
});

test('dates: empty, nonexistent and already converted', () => {
  const d = new Date(Date.UTC(2026, 0, 5));
  assert.equal(parseDate(d), d);
  assert.equal(parseDate(undefined), null);
  assert.equal(formatDate('31/12/2026'), '');
  assert.equal(fullYears(parseDate('2026-07-01'), parseDate('2025-01-01')), 0);
  assert.equal(fullMonths(parseDate('2026-07-01'), parseDate('2026-01-01')), 0);
});

test('today: the date is the one in Brasília, not the one of the server', t => {
  // 1 am on January 1 in London is still 10 pm on December 31 in Brasília
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-01T01:00:00Z') });
  assert.equal(todayInBrazil(), '2026-12-31');
  assert.equal(todayInBrazil('2026-05-01'), '2026-05-01');
});

test('provisional table notices: section without a note and without a list', () => {
  assert.deepEqual(provisionalSections({ inss: { provisional: true } }, ['inss', 'missing']), [
    { section: 'inss', note: '' },
  ]);
  assert.deepEqual(provisionalSections(t27, undefined), []);
});

test("work hours: a transition without its own DSR rule keeps the year's; without a transition, the one for the whole year applies", () => {
  const t = withParts(t26, {
    labor: { transition: { effectiveFrom: '2026-12-16', weeklyHours: 42, monthlyDivisor: 210 } },
  });
  assert.deepEqual(currentWorkHours(t, '2026-12-20'), { weeklyHours: 42, monthlyDivisor: 210, dsrMethod: 'days' });
  assert.equal(currentWorkHours(withParts(t26, { labor: { transition: null } }), '2026-12-20').monthlyDivisor, 220);
});

test('self-employed INSS: plans of the optional contributor, unknown plan and a table without codes', () => {
  // 11% of 1,621.00 = 178.31
  const s = contributorInss(5000, 'optional-simplified', t26);
  assert.deepEqual([s.value, s.remark, s.code], [178.31, 'over-minimum', '1473']);
  // 20% of 1,621.00 = 324.20
  const below = contributorInss(100, 'optional-standard', t26);
  assert.deepEqual([below.value, below.remark], [324.2, 'below-minimum']);
  assert.throws(() => contributorInss(1000, 'other', t26), /Unknown INSS plan: other/);
  const ci = { ...t26.inss.individualContributor, codes: undefined };
  assert.equal(
    contributorInss(3000, 'individual-standard', withParts(t26, { inss: { individualContributor: ci } })).code,
    ''
  );
  assert.equal(employeeInss(0, t26).effectiveRate, 0);
});

test('income tax: a deduction larger than the base zeroes the tax; a year without the reduction law charges the full tax', () => {
  // base 6,000 − 607.20 = 5,392.80 × 27.5% − 908.73 = 574.29
  const withoutLaw = withParts(t26, { irrf: { reduction: undefined } });
  assert.equal(monthlyIrrf({ income: 6000 }, withoutLaw).value, 574.29);
  assert.deepEqual(monthlyReduction(4000, 100, withoutLaw), { value: 0, type: 'none', theoretical: 0 });
  assert.equal(monthlyIrrf({ income: 6000, applyReduction: false }, t26).value, 574.29);
  // without the simplified deduction and without deductions: 6,000 × 27.5% − 908.73 = 741.27; reduction 179.75
  const legal = monthlyIrrf({ income: 6000, allowSimplified: false }, t26);
  assert.deepEqual([legal.method, legal.taxBeforeReduction, legal.value], ['legal', 741.27, 561.52]);
  assert.equal(monthlyIrrf({ income: 6000, alimony: 9000 }, t26).value, 0);
  assert.equal(monthlyIrrf({ income: 0 }, t26).effectiveRate, 0);
  // other deductions: 10,000 − 988.09 − 500 = 8,511.91 × 27.5% − 908.73 = 1,432.05
  assert.equal(monthlyIrrf({ income: 10000, inss: 988.09, otherTaxDeductions: 500 }, t26).value, 1432.05);
});

test('income tax: a table whose last bracket has a limit also uses that bracket above it', () => {
  const brackets = t26.irrf.brackets.map(f => ({ ...f, upTo: f.upTo ?? 9000 }));
  const r = taxFromTable(10000, withParts(t26, { irrf: { brackets } }));
  assert.deepEqual([r.bracket, r.value], [5, 1841.27]); // 10,000 × 27.5% − 908.73
});

test('net salary and cost with a zero salary do not divide by zero', () => {
  assert.equal(netSalary({}, t26).effectiveRate, 0);
  assert.equal(employerCost(0, t26).factor, 0);
  assert.equal(annualClt({}, t26).annualEffectiveRate, 0);
  // the default regime is the general one: base of 3,583.33 × 27.8% = 996.17
  assert.equal(employerCost(3000, t26).employerCharges, 996.17);
});

test('gross from net: with high deductions, the search goes past twice the net', () => {
  // net of 1,000 with 5,000 of other deductions: 6,000 must be left after INSS and income tax.
  // 8,000 − INSS 921.51 (411.1122 + 3,645.73 × 14%) = base of 7,078.49; income tax 7,078.49 × 27.5% − 908.73 = 1,037.85;
  // 6,040.64 is left: the gross is a little below 8,000, above 2 × 1,000 + 1,000
  const r = grossFromNet({ net: 1000, otherPayrollDeductions: 5000 }, t26);
  assert.ok(r.gross > 7900 && r.gross < 8000, `bruto ${r.gross}`);
  assert.ok(Math.abs(r.detail.net - 1000) <= 0.01);
});

test('13th salary and vacation: year rules that allow neither the simplified deduction nor the reduction', () => {
  const t = withParts(t26, {
    irrf: {
      rules: {
        simplifiedOnThirteenth: false,
        reductionOnThirteenth: false,
        simplifiedOnVacation: false,
        reductionOnVacation: false,
      },
    },
  });
  // 13th of 5,000: base 5,000 − 501.51 = 4,498.49 × 22.5% − 675.49 = 336.67, without reduction
  assert.equal(thirteenthSalary({ salary: 5000 }, t).irrf.value, 336.67);
  // vacation of 3,000 + 1,000: base 4,000 − 368.60 = 3,631.40 × 15% − 394.16 = 150.55
  assert.equal(vacation({ salary: 3000 }, t).irrf.value, 150.55);
  // termination with a 13th of 5,000 (10/12 of 6,000): same calculation, 336.67
  const r = termination(
    { salary: 6000, hireDate: '2025-01-01', exitDate: '2026-10-31', type: 'resignation', fgtsBalance: 0 },
    t
  );
  assert.equal(value(r, 'thirteenth'), 5000);
  assert.equal(value(r, 'thirteenthIrrf'), 336.67);
  // table without the rules section: the default applies, with reduction (5,000 is exempt)
  const withoutRules = withParts(t26, { irrf: { rules: undefined } });
  assert.equal(thirteenthSalary({ salary: 5000 }, withoutRules).irrf.value, 0);
  assert.equal(vacation({ salary: 3000 }, withoutRules).irrf.value, 0);
  assert.equal(
    termination(
      { salary: 6000, hireDate: '2025-01-01', exitDate: '2026-10-31', type: 'resignation', fgtsBalance: 0 },
      withoutRules
    ).thirteenthIrrf.value,
    0
  );
});

test('13th salary and vacation: a blank field means the whole year or the 30 days; zero days pays no vacation', () => {
  assert.equal(thirteenthSalary({ salary: 3000, months: '' }, t26).gross, 3000);
  assert.equal(thirteenthSalary({ salary: 3000, months: null }, t26).gross, 3000);
  assert.equal(vacation({ salary: 3000, days: '' }, t26).days, 30);
  assert.equal(vacation({ salary: 3000, days: null }, t26).days, 30);
  assert.equal(vacation({ salary: 3000, days: 0 }, t26).gross, 0);
  assert.equal(vacation({ salary: 3000, days: 45 }, t26).days, 30);
});

test('overtime: percentage of the collective agreement, DSR without working days and the method of the table', () => {
  // 2,200 ÷ 220 = 10; with 70% = 17 per hour; 10 h = 170
  const r = overtime({ salary: 2200, hours50: 10, percentage50: 0.7, workingDays: 25, restDays: 5 }, t26);
  assert.deepEqual([r.divisor, r.total50, r.dsrMethod, r.dsr], [220, 170, 'days', 34]); // 170 ÷ 25 × 5
  assert.equal(overtime({ salary: 2200, hours50: 10, percentage50: '' }, t26).total50, 150);
  assert.equal(overtime({ salary: 2200, hours50: 10, percentage50: null }, t26).total50, 150);
  assert.deepEqual(dsr(100, { dsrMethod: 'days', workingDays: 0, restDays: 5 }, t26), { method: 'days', value: 0 });
});

test('night shift premium: percentage of the collective agreement; blank means the one in the CLT', () => {
  // 10/h × 30% × 80 paid h = 240; when blank, 20% = 160
  const e = { salary: 2200, divisor: 220, nightHours: 70, dsrMethod: 'sixth' };
  assert.equal(nightShiftPremium({ ...e, percentage: 0.3 }, t26).additional, 240);
  assert.equal(nightShiftPremium({ ...e, percentage: '' }, t26).additional, 160);
  assert.equal(nightShiftPremium({ ...e, percentage: null }, t26).additional, 160);
});

test('hourly rate: without given work hours, uses those of the table and 5 days a week', () => {
  // 44 h × 5 = 220; 4,400 ÷ 220 = 20; 44 ÷ 5 = 8.8 h per day = 176
  const r = hourlyAndDailyPay({ salary: 4400 }, t26);
  assert.deepEqual([r.divisor, r.hourlyRate, r.hoursPerDay, r.workedDayPay], [220, 20, 8.8, 176]);
  assert.equal(
    hourlyAndDailyPay({ salary: 4400, hoursPerWeek: 0.0001 }, t26).hourlyRate,
    0,
    'work hours that round to zero do not divide by zero'
  );
});

test('FGTS: blank rate, apprentice and no deposit on 13th salary and vacation', () => {
  // 3% a year over 1,000 for 12 months, without deposits: 1,030
  assert.equal(accumulatedFgts({ salary: 0, initialBalance: 1000, months: 12, annualRate: '' }, t26).balance, 1030);
  assert.equal(accumulatedFgts({ salary: 0, initialBalance: 1000, months: 12, annualRate: null }, t26).balance, 1030);
  // apprentice: 2% of 1,500 = 30 per month × 12 = 360, without the annual extra
  const r = accumulatedFgts(
    { salary: 1500, months: 12, annualRate: 0, apprentice: true, includeThirteenthAndVacation: false },
    t26
  );
  assert.deepEqual([r.monthlyDeposit, r.annualExtra, r.balance], [30, 0, 360]);
  // table whose last bracket has a limit: above it the last one applies (5% + 2,900)
  const brackets = t26.fgts.birthdayWithdrawal.map(f => ({ ...f, upTo: f.upTo ?? 25000 }));
  assert.equal(birthdayWithdrawal(30000, withParts(t26, { fgts: { birthdayWithdrawal: brackets } })).value, 4400);
});

test('unemployment insurance: no salaries, a claim outside the list and a table without rounding', () => {
  const emptyMessage = unemploymentInsurance({}, t26);
  assert.deepEqual(
    [emptyMessage.average, emptyMessage.claimNumber, emptyMessage.eligible, emptyMessage.total],
    [0, 1, false, 0]
  );
  assert.equal(insuranceInstallments(12, 'x', t26).installments, 4); // the 1st claim rule applies
  assert.equal(insuranceInstallments(6, 9, t26).installments, 3); // above the 3rd, the 3rd claim rule applies
  // 2,500: (2,500 − 2,222.17) × 0.5 + 1,777.74 = 1,916.655 -> 1,916.66, without rounding up to 1,917
  assert.equal(
    insuranceInstallment(2500, withParts(t26, { unemploymentInsurance: { roundUp: false } })).value,
    1916.66
  );
});

test('MEI: an unknown activity falls back to services; zero month and limit do not break', () => {
  assert.equal(meiDas({ activity: 'x' }, t26).total, 86.05); // 81.05 + 5 of ISS
  assert.equal(meiLimit({ openingMonth: 13 }, t26).limit, 81000);
  assert.equal(meiLimit({ billed: 10 }, withParts(t26, { mei: { annualLimit: 0 } })).used, 0);
  // trucker opened in October: 3 × 20,966.67 = 62,900.01
  assert.equal(meiLimit({ trucker: true, openingMonth: 10 }, t26).limit, 62900.01);
});

test('loan: an empty term becomes 1 month; compound interest stops at 1,200 months', () => {
  // 1,000 at 1% in 1 installment: 1,010
  const p = priceLoan({ value: 1000, interestRate: 0.01, ratePeriod: 'month' });
  assert.deepEqual([p.months, p.firstInstallment, p.totalPaid], [1, 1010, 1010]);
  assert.equal(compoundInterest({ initial: 1, interestRate: 0, months: 5000 }).months, 1200);
});

test('raise: empty fields, a reduction and a percentage without a current salary', () => {
  assert.equal(raise({ current: 3000 }).newSalary, 3000);
  assert.equal(raise({ current: 3000, newSalary: '', percentage: -0.1 }).newSalary, 2700);
  assert.equal(raise({ current: 3000, newSalary: null, percentage: 0.1 }).mode, 'amount');
  assert.equal(raise({ current: 0, newSalary: 2000 }).percentage, 0);
});

test('Simples Nacional: unknown annex, zero revenue and above the last bracket', () => {
  assert.throws(() => simplesNacional(1000, 'IX', t26), /Unknown annex: IX/);
  assert.equal(simplesNacional(0, 'III', t26).effectiveRate, 0.06);
  // 6 million in Annex III of 2026: (6,000,000 × 33% − 648,000) ÷ 6,000,000 = 22.2%
  const r = simplesNacional(6000000, 'III', t26);
  assert.equal(r.bracket, 6);
  assert.ok(Math.abs(r.effectiveRate - 0.222) < 1e-9);
});

test('PJ always in Annex III: automatic minimum pró-labore or the given one', () => {
  // 10,000/month: DAS 6% = 600. Pró-labore 1,621: INSS 178.31, income tax zero.
  // year: 12 × (1,621 − 178.31) + (120,000 − 7,200 − 19,452 − 0) = 17,312.28 + 93,348 = 110,660.28
  const auto = pjSide({ revenue: 10000, activity: 'annex-iii' }, t26);
  assert.equal(auto.alternatives.length, 1);
  assert.equal(auto.automaticProLabore, true);
  assert.deepEqual(
    [auto.best.strategy, auto.best.monthlyDas, auto.best.proLabore, auto.best.annualNet],
    ['annex-iii', 600, 1621, 110660.28]
  );
  // given as 3,000: INSS 330; year: 12 × 2,670 + (120,000 − 7,200 − 36,000) = 108,840
  const inf = pjSide({ revenue: 10000, activity: 'annex-iii', proLabore: 3000 }, t26);
  assert.deepEqual([inf.automaticProLabore, inf.best.proLabore, inf.best.annualNet], [false, 3000, 108840]);
});

test('PJ: zero revenue, 11 billed months and when the minimum already reaches factor R', () => {
  const zero = pjSide({ revenue: 0, activity: 'factor-r', proLabore: 2000 }, t26);
  assert.deepEqual([zero.best.annex, zero.best.factorR], ['V', 0]);
  assert.equal(pjScenario({ revenue: 10000, billedMonths: 11, annex: 'III' }, t26).annualDas, 6600); // 110,000 × 6%
  // 28% of 5,000 = 1,400, below the minimum: there is only one strategy
  assert.equal(pjSide({ revenue: 5000, activity: 'factor-r' }, t26).alternatives.length, 1);
});

test('PJ: with high revenue, the minimum pró-labore in Annex V leaves more than factor R', () => {
  // 62.000/month = 744,000 in the year (4th bracket)
  const pj = pjSide({ revenue: 62000, activity: 'factor-r' }, t26);
  const [factor, minimum] = pj.alternatives;
  // factor R: DAS 744,000 × 16% − 35,640 = 83,400; pró-labore 17,360, INSS 932.31 (ceiling), income tax 16,427.69 × 27.5% − 908.73 = 3,608.88
  // year: 12 × 12,818.81 + (744,000 − 83,400 − 208,320) = 153,825.72 + 452,280 = 606,105.72
  assert.deepEqual([factor.annualDas, factor.proLaboreIrrf, factor.annualNet], [83400, 3608.88, 606105.72]);
  // minimum: DAS 744,000 × 20.5% − 17,100 = 135,420; year: 12 × 1,442.69 + (744,000 − 135,420 − 19,452) = 606,440.28
  assert.deepEqual([minimum.annualDas, minimum.annualNet], [135420, 606440.28]);
  assert.equal(pj.best.strategy, 'minimum-pro-labore');
});

test('CLT x PJ: who wins, a tie and a zero CLT salary', () => {
  const clt = cltPj({ salary: 8000, benefits: 1000, revenue: 5000, activity: 'factor-r' }, t26);
  assert.equal(clt.winner, 'clt');
  assert.ok(clt.monthlyDifference < 0);
  // tie: benefits that make up exactly the difference. PJ of 10,000 in Annex III leaves 110,660.28 (calculation above);
  // CLT of 3,000: 36,648.20 net + 3,200 of FGTS = 39,848.20; 70,812.08 is missing ÷ 12 = 5,901.0067 per month
  const tie = cltPj({ salary: 3000, benefits: 70812.08 / 12, revenue: 10000, activity: 'annex-iii' }, t26);
  assert.equal(tie.annualDifference, 0);
  assert.equal(tie.winner, 'tie');
  // without a salary, the package is only high benefits: the break-even search keeps going and the ratio is zero
  const withoutSalary = cltPj({ salary: 0, benefits: 100, revenue: 5000, activity: 'factor-r', accountant: 5000 }, t26);
  assert.equal(withoutSalary.equivalentRatio, 0);
  assert.ok(withoutSalary.equivalentRevenue > 5000, 'must cover the 5,000 of the accountant');
});

test('termination: an unknown type counts as without cause; inverted dates produce no twelfths', () => {
  const r = termination(
    { salary: 3000, hireDate: '2023-03-10', exitDate: '2026-09-25', type: 'x', notice: 'x', fgtsBalance: 10000 },
    t26
  );
  assert.deepEqual([r.type, r.notice, r.net], ['without-cause', 'paid', 11165.28]);
  assert.deepEqual(allowedNotices('x'), ['paid', 'worked']);
  assert.equal(countThirteenthTwelfths(parseDate('2026-05-01'), parseDate('2026-04-01'), t26), 0);
  assert.equal(countVacationTwelfths(parseDate('2026-05-01'), parseDate('2026-04-01'), t26).twelfths, 0);
});

test('termination: one day worked, hired in the year of exit and vacation alert', () => {
  // 1 day: 3,000 ÷ 30 = 100; INSS 7.5% = 7.50
  const one = termination(
    { salary: 3000, hireDate: '2026-05-10', exitDate: '2026-05-10', type: 'contract-end', fgtsBalance: 0 },
    t26
  );
  assert.equal(one.finalMonthDays, 1);
  assert.deepEqual([value(one, 'finalSalary'), one.net], [100, 92.5]);
  const alert = hireDate =>
    termination({ salary: 3000, hireDate, exitDate: '2026-09-25', type: 'with-cause' }, t26).alerts[0];
  assert.match(alert('2025-03-10'), /completou 1 período de férias/);
  assert.match(alert('2023-03-10'), /completou 3 períodos de férias/);
});

test('termination: two accrued periods at the regular rate and two in double', () => {
  // regular: 2 × 3,000 × 4/3 = 8,000; double: 2 × 2 × 3,000 × 4/3 = 16,000
  const r = termination(
    {
      salary: 3000,
      hireDate: '2020-01-01',
      exitDate: '2026-09-25',
      type: 'with-cause',
      accruedVacationRegular: 2,
      accruedVacationDouble: 2,
      fgtsBalance: '',
    },
    t26
  );
  assert.deepEqual([value(r, 'accruedVacation'), value(r, 'accruedVacationDouble')], [8000, 16000]);
  assert.equal(r.fgts.estimated, true);
  assert.equal(
    termination(
      { salary: 3000, hireDate: '2020-01-01', exitDate: '2026-09-25', type: 'with-cause', fgtsBalance: null },
      t26
    ).fgts.estimated,
    true
  );
  assert.equal(iso(parseDate('2026-09-25')), '2026-09-25');
});

test('termination in 2027 with the frozen copy: minimum wage of R$ 1,743', () => {
  // 30 days of final salary = 1,743; INSS 7.5% = 130.73 (130.725); 13th 6/12 = 871.50, INSS 65.36 (65.3625)
  const r = termination(
    {
      salary: 1743,
      hireDate: '2026-07-01',
      exitDate: '2027-06-30',
      type: 'resignation',
      notice: 'worked',
      fgtsBalance: 0,
    },
    t27
  );
  assert.deepEqual(
    [value(r, 'finalSalary'), value(r, 'finalSalaryInss'), value(r, 'thirteenth'), value(r, 'thirteenthInss')],
    [1743, 130.73, 871.5, 65.36]
  );
  assert.equal(r.net, 2418.41); // 2,614.50 − 196.09
});
