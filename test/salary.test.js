import test from 'node:test';
import assert from 'node:assert/strict';
import { employeeInss, contributorInss } from '../src/calc/inss.js';
import { monthlyIrrf, taxFromTable, monthlyReduction } from '../src/calc/irrf.js';
import { netSalary, grossFromNet, employerCost } from '../src/calc/salary.js';
import { thirteenthSalary } from '../src/calc/thirteenth.js';
import { vacation, annualClt } from '../src/calc/vacation.js';
import { t26, t27 } from './_tables.js';

// All the expected values below were worked out by hand (see the comments).

test('INSS 2026: limits of each bracket', () => {
  // 1,621.00 × 7.5% = 121.575 -> 121.58
  assert.equal(employeeInss(1621, t26).value, 121.58);
  // + (2,902.84 − 1,621.00) × 9% = 115.3656 -> total 236.9406
  assert.equal(employeeInss(2902.84, t26).value, 236.94);
  // + (4,354.27 − 2,902.84) × 12% = 174.1716 -> total 411.1122
  assert.equal(employeeInss(4354.27, t26).value, 411.11);
  // + (8,475.55 − 4,354.27) × 14% = 576.9792 -> total 988.0914
  assert.equal(employeeInss(8475.55, t26).value, 988.09);
  assert.equal(employeeInss(8475.56, t26).value, 988.09);
  assert.equal(employeeInss(30000, t26).value, 988.09);
  assert.equal(employeeInss(30000, t26).aboveCeiling, true);
  assert.equal(employeeInss(0, t26).value, 0);
});

test('INSS 2026: amounts in the middle of the brackets and breakdown', () => {
  // 3,000: 236.9406 + 97.16 × 12% (11.6592) = 248.5998
  const r = employeeInss(3000, t26);
  assert.equal(r.value, 248.6);
  assert.equal(r.brackets.length, 3);
  assert.deepEqual(
    r.brackets.map(f => f.rate),
    [0.075, 0.09, 0.12]
  );
  assert.equal(r.brackets[2].slice, 97.16);
  // 5,000: 411.1122 + 645.73 × 14% (90.4022) = 501.5144
  assert.equal(employeeInss(5000, t26).value, 501.51);
  // 1,000 (below the minimum, e.g. part-time work): 75.00
  assert.equal(employeeInss(1000, t26).value, 75);
});

test('provisional INSS 2027: floor at the new minimum wage, other brackets from 2026', () => {
  // 1,743 × 7.5% = 130.725 -> 130.73
  assert.equal(employeeInss(1743, t27).value, 130.73);
  // 3,000: 130.725 + (2,902.84 − 1,743) × 9% (104.3856) + 97.16 × 12% (11.6592) = 246.7698
  assert.equal(employeeInss(3000, t27).value, 246.77);
});

test('INSS of individual and optional contributors (2026)', () => {
  assert.equal(contributorInss(3000, 'individual-standard', t26).value, 600);
  assert.equal(contributorInss(500, 'individual-standard', t26).value, 324.2); // minimum: 20% of 1,621
  assert.equal(contributorInss(20000, 'optional-standard', t26).value, 1695.11); // ceiling: 20% of 8,475.55
  assert.equal(contributorInss(3000, 'individual-simplified', t26).value, 178.31); // 11% of 1,621
  assert.equal(contributorInss(0, 'optional-low-income', t26).value, 81.05); // 5% of 1,621
  assert.equal(contributorInss(4000, 'individual-pj', t26).value, 440);
  assert.equal(contributorInss(10000, 'individual-pj', t26).value, 932.31); // 11% of the ceiling
  assert.equal(contributorInss(3000, 'individual-standard', t26).code, '1007');
});

test('progressive income tax table: bracket limits', () => {
  assert.equal(taxFromTable(2428.8, t26).value, 0);
  assert.equal(taxFromTable(2428.81, t26).bracket, 2);
  // 2,826.65 × 7.5% − 182.16 = 29.84
  assert.equal(taxFromTable(2826.65, t26).value, 29.84);
  // 3,751.05 × 15% − 394.16 = 168.50
  assert.equal(taxFromTable(3751.05, t26).value, 168.5);
  // 4,664.68 × 22.5% − 675.49 = 374.06
  assert.equal(taxFromTable(4664.68, t26).value, 374.06);
  // 10,000 × 27.5% − 908.73 = 1,841.27
  assert.equal(taxFromTable(10000, t26).value, 1841.27);
});

test('reduction of Law 15,270/2025: limits', () => {
  assert.deepEqual(monthlyReduction(5000, 312.89, t26), { value: 312.89, type: 'total', theoretical: 312.89 });
  assert.equal(monthlyReduction(4000, 100, t26).value, 100); // never exceeds the tax
  // 5,000.01: 978.62 − 0.133145 × 5,000.01 = 312.89
  assert.equal(monthlyReduction(5000.01, 400, t26).value, 312.89);
  // 6,000: 978.62 − 798.87 = 179.75
  assert.equal(monthlyReduction(6000, 564.85, t26).value, 179.75);
  // 7,350: 978.62 − 978.61575 = 0.00
  assert.equal(monthlyReduction(7350, 884.13, t26).value, 0);
  assert.equal(monthlyReduction(7350.01, 884.13, t26).type, 'none');
});

test('official examples (MGI/Sipec notice 566295 and the Receita, the federal tax authority): simplified deduction only', () => {
  const irrf = income => monthlyIrrf({ income, inss: 0 }, t26);
  assert.equal(irrf(4000).value, 0);
  assert.equal(irrf(5000).taxBeforeReduction, 312.89);
  assert.equal(irrf(5000).value, 0);
  assert.equal(irrf(5250).taxBeforeReduction, 369.14);
  assert.equal(irrf(5250).reduction.value, 279.61);
  assert.equal(irrf(5250).value, 89.53);
  assert.equal(irrf(6000).taxBeforeReduction, 574.29);
  assert.equal(irrf(6000).value, 394.54);
  // 7,350 with a social security deduction of 838.60: base 6,511.40 -> 881.91, without reduction
  assert.equal(monthlyIrrf({ income: 7350, inss: 838.6 }, t26).value, 881.91);
});

test('net salary 2026: cases worked out by hand', () => {
  // minimum: 1,621 − 121.58 = 1,499.42
  assert.equal(netSalary({ gross: 1621 }, t26).net, 1499.42);
  // 3,000: INSS 248.60; simplified -> base 2,392.80 (exempt)
  let r = netSalary({ gross: 3000 }, t26);
  assert.equal(r.irrf.method, 'simplified');
  assert.equal(r.irrf.value, 0);
  assert.equal(r.net, 2751.4);
  assert.equal(r.fgts, 240);
  // 5,000: INSS 501.51; income tax 312.89 zeroed by the reduction
  r = netSalary({ gross: 5000 }, t26);
  assert.equal(r.irrf.taxBeforeReduction, 312.89);
  assert.equal(r.irrf.value, 0);
  assert.equal(r.net, 4498.49);
  // 5,250: INSS 536.51; income tax 369.14 − 279.61 = 89.53
  r = netSalary({ gross: 5250 }, t26);
  assert.equal(r.inss.value, 536.51);
  assert.equal(r.irrf.value, 89.53);
  assert.equal(r.net, 4623.96);
  // 6,000: INSS 641.51 > 607.20 -> legal deductions; base 5,358.49; income tax 564.85 − 179.75 = 385.10
  r = netSalary({ gross: 6000 }, t26);
  assert.equal(r.irrf.method, 'legal');
  assert.equal(r.irrf.base, 5358.49);
  assert.equal(r.irrf.taxBeforeReduction, 564.85);
  assert.equal(r.irrf.value, 385.1);
  assert.equal(r.net, 4973.39);
  // 7,350: INSS 830.51; base 6,519.49; income tax 884.13; reduction 0
  r = netSalary({ gross: 7350 }, t26);
  assert.equal(r.irrf.value, 884.13);
  assert.equal(r.net, 5635.36);
  // 10,000: INSS 988.09; base 9,011.91; income tax 1,569.55
  r = netSalary({ gross: 10000 }, t26);
  assert.equal(r.irrf.value, 1569.55);
  assert.equal(r.net, 7442.36);
});

test('net salary: dependents, alimony and other deductions', () => {
  // 6,000 with 2 dependents: deductions 641.51 + 379.18; base 4,979.31; income tax 460.58 − 179.75 = 280.83
  let r = netSalary({ gross: 6000, dependents: 2 }, t26);
  assert.equal(r.irrf.deductions.dependentsAmount, 379.18);
  assert.equal(r.irrf.value, 280.83);
  assert.equal(r.net, 5077.66);
  // 10,000 with alimony of 1,000 and other deductions of 200: base 8,011.91; income tax 1,294.55
  r = netSalary({ gross: 10000, alimony: 1000, otherPayrollDeductions: 200 }, t26);
  assert.equal(r.irrf.value, 1294.55);
  assert.equal(r.net, 10000 - 988.09 - 1294.55 - 1000 - 200);
});

test('net salary 2027 (provisional): minimum wage and R$ 5,000', () => {
  assert.equal(netSalary({ gross: 1743 }, t27).net, 1612.27);
  // provisional 2027 INSS of 5,000: 130.725 + 104.3856 + 174.1716 + 90.4022 = 499.6844
  const r = netSalary({ gross: 5000 }, t27);
  assert.equal(r.inss.value, 499.68);
  assert.equal(r.irrf.value, 0);
  assert.equal(r.net, 4500.32);
});

test('gross from net: goes back exactly to the original gross', () => {
  for (const gross of [1621, 2500, 3000, 4999.99, 5000, 5250, 6000, 7350, 7351, 8475.55, 10000, 25000]) {
    const net = netSalary({ gross }, t26).net;
    const r = grossFromNet({ net }, t26);
    // in the income tax reduction range each cent of net pay corresponds to ~2 cents of gross pay: we return the lower one
    assert.ok(r.gross <= gross + 0.001 && gross - r.gross <= 0.031, `bruto ${gross} -> ${r.gross}`);
    assert.ok(r.detail.net >= net && r.detail.net - net <= 0.01);
  }
  assert.equal(grossFromNet({ net: 4498.49 }, t26).gross, 5000);
  const withDependents = grossFromNet({ net: 5077.66, dependents: 2 }, t26);
  assert.equal(withDependents.gross, 6000);
  assert.equal(grossFromNet({ net: 0 }, t26).gross, 0);
});

test('net grows whenever gross grows (no step in the income tax reduction)', () => {
  let previous = 0;
  for (let b = 1500; b <= 12000; b += 12.5) {
    const l = netSalary({ gross: b }, t26).net;
    assert.ok(l > previous, `queda em ${b}`);
    previous = l;
  }
});

test('cost for the company', () => {
  // 3,000: 13th 250 + vacation 333.33 = base 3,583.33; FGTS 8% = 286.67; employer charges 27.8% = 996.17
  const g = employerCost(3000, t26, 'general');
  assert.equal(g.fgts, 286.67);
  assert.equal(g.employerCharges, 996.17);
  assert.equal(g.total, 4866.17);
  const s = employerCost(3000, t26, 'simples');
  assert.equal(s.employerCharges, 0);
  assert.equal(s.total, 3870);
});

test('13th salary', () => {
  // 6,000 the whole year: 1st 3,000; INSS 641.51; income tax 385.10; 2nd 1,973.39
  let r = thirteenthSalary({ salary: 6000 }, t26);
  assert.equal(r.gross, 6000);
  assert.equal(r.firstInstallment, 3000);
  assert.equal(r.secondInstallment, 1973.39);
  assert.equal(r.net, 4973.39);
  // proportional: 3,000 with 7 months = 1,750; INSS 121.575 + 129 × 9% (11.61) = 133.185 -> 133.19
  r = thirteenthSalary({ salary: 3000, months: 7 }, t26);
  assert.equal(r.gross, 1750);
  assert.equal(r.firstInstallment, 875);
  assert.equal(r.inss.value, 133.19);
  assert.equal(r.irrf.value, 0);
  assert.equal(r.secondInstallment, 741.81);
  // with an average of variable pay
  assert.equal(thirteenthSalary({ salary: 2000, variablePayAverage: 400 }, t26).gross, 2400);
  assert.equal(thirteenthSalary({ salary: 2000, months: 0 }, t26).gross, 0);
});

test('vacation', () => {
  // 3,000, 30 days: 3,000 + 1,000; INSS 368.60; income tax 0 (114.76 zeroed by the reduction)
  let r = vacation({ salary: 3000 }, t26);
  assert.equal(r.third, 1000);
  assert.equal(r.inss.value, 368.6);
  assert.equal(r.irrf.taxBeforeReduction, 114.76);
  assert.equal(r.irrf.value, 0);
  assert.equal(r.net, 3631.4);
  // 20 days + 10 sold: 2,000 + 666.67 + 1,000 + 333.33; INSS only over 2,666.67 = 215.69
  r = vacation({ salary: 3000, days: 20, soldDays: 10 }, t26);
  assert.equal(r.vacationAmount, 2000);
  assert.equal(r.third, 666.67);
  assert.equal(r.cashOut, 1000);
  assert.equal(r.cashOutThird, 333.33);
  assert.equal(r.inss.value, 215.69);
  assert.equal(r.net, 3784.31);
  // the 13th advance comes in without deductions
  r = vacation({ salary: 3000, advanceThirteenth: true }, t26);
  assert.equal(r.thirteenthAdvance, 1500);
  assert.equal(r.net, 5131.4);
  // days + sold days never exceed 30
  r = vacation({ salary: 3000, days: 30, soldDays: 10 }, t26);
  assert.equal(r.days, 20);
  // 9,000: vacation 12,000; INSS ceiling 988.09; base 11,011.91; income tax 2,119.55, without reduction
  r = vacation({ salary: 9000 }, t26);
  assert.equal(r.inss.value, 988.09);
  assert.equal(r.irrf.value, 2119.55);
});

test('yearly view of the CLT (formal employment)', () => {
  const a = annualClt({ gross: 3000 }, t26);
  // 11 × 2,751.40 + vacation 3,631.40 + 13th 2,751.40
  assert.equal(a.annualNet, 36648.2);
  assert.equal(a.annualGross, 40000);
  assert.equal(a.annualFgts, 3200);
});

test('employee INSS: above the ceiling, the base and the sum of the slices stop at the ceiling', () => {
  const r = employeeInss(20000, t26);
  assert.equal(r.base, 20000);
  assert.equal(r.taxBase, 8475.55);
  assert.equal(r.aboveCeiling, true);
  assert.equal(
    r.brackets.reduce((s, f) => s + f.slice, 0),
    8475.55
  );
  assert.equal(r.value, employeeInss(8475.55, t26).value);
  assert.equal(employeeInss(8475.55, t26).aboveCeiling, false);
});
