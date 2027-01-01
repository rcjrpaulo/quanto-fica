import test from 'node:test';
import assert from 'node:assert/strict';
import { roundTo, brl, shortBrl, num, pct, parseNumber } from '../src/calc/util.js';
import { parseDate, iso, addMonths, addDays, fullMonths, fullYears, formatDate } from '../src/calc/dates.js';
import { currentYear, tableForYear, currentWorkHours, provisionalSections } from '../src/calc/tables.js';
import { tables, t26, t27 } from './_tables.js';

test('rounding half up without floating point error', () => {
  assert.equal(roundTo(121.575), 121.58);
  assert.equal(roundTo(24.195), 24.2);
  assert.equal(roundTo(1.005), 1.01);
  assert.equal(roundTo(2.675), 2.68);
  assert.equal(roundTo(-1.005), -1.01);
  assert.equal(roundTo(0.004), 0);
});

test('formatting of reais and percentages', () => {
  assert.equal(brl(1234.5), 'R$\u00a01.234,50');
  assert.equal(brl(0), 'R$\u00a00,00');
  assert.equal(brl(-10), '-R$\u00a010,00');
  assert.equal(shortBrl(5000), 'R$\u00a05.000');
  assert.equal(shortBrl(1621.5), 'R$\u00a01.621,50');
  assert.equal(num(1234567.891), '1.234.567,89');
  assert.equal(pct(0.075), '7,5%');
  assert.equal(pct(0.14), '14%');
  assert.equal(pct(0.133145), '13,3145%');
  assert.equal(pct(0.08531, 2), '8,53%');
});

test('parsing of numbers typed in the Brazilian format', () => {
  assert.equal(parseNumber('5.000,50'), 5000.5);
  assert.equal(parseNumber('R$ 5.000'), 5000);
  assert.equal(parseNumber('5000'), 5000);
  assert.equal(parseNumber('5000.50'), 5000.5);
  assert.equal(parseNumber('1.234.567'), 1234567);
  assert.equal(parseNumber('7,5%'), 7.5);
  assert.equal(parseNumber('0,5'), 0.5);
  assert.ok(Number.isNaN(parseNumber('abc')));
  assert.ok(Number.isNaN(parseNumber('')));
});

test('dates: full months and years', () => {
  assert.equal(iso(addMonths(parseDate('2026-01-31'), 1)), '2026-02-28');
  assert.equal(iso(addDays(parseDate('2026-09-25'), 39)), '2026-11-03');
  assert.equal(fullMonths(parseDate('2023-03-10'), parseDate('2026-09-26')), 42);
  assert.equal(fullYears(parseDate('2024-07-01'), parseDate('2026-06-30')), 1);
  assert.equal(fullYears(parseDate('2024-07-01'), parseDate('2026-07-01')), 2);
  assert.equal(formatDate('2026-12-30'), '30/12/2026');
  assert.equal(parseDate('2026-02-30'), null);
});

test('current table by date', () => {
  assert.equal(currentYear(tables, '2026-12-30'), 2026);
  assert.equal(currentYear(tables, '2027-01-01'), 2027);
  assert.equal(currentYear(tables, '2028-03-01'), 2027);
  assert.equal(currentYear(tables, '2020-03-01'), 2026);
  assert.equal(tableForYear(tables, 2027, '2026-12-30').year, 2027);
  assert.equal(tableForYear(tables, 1999, '2026-12-30').year, 2026);
});

test('work hours and divisor change on 16 December (Constitutional Amendment 141/2026)', () => {
  assert.deepEqual(currentWorkHours(t26, '2026-12-15'), { weeklyHours: 44, monthlyDivisor: 220, dsrMethod: 'days' });
  assert.deepEqual(currentWorkHours(t26, '2026-12-16'), { weeklyHours: 42, monthlyDivisor: 210, dsrMethod: 'sixth' });
  assert.deepEqual(currentWorkHours(t27, '2027-06-01'), { weeklyHours: 42, monthlyDivisor: 210, dsrMethod: 'sixth' });
  assert.equal(currentWorkHours(t27, '2027-12-16').monthlyDivisor, 200);
});

test('tables: internal consistency of every year published on the site', () => {
  for (const t of Object.values(tables)) {
    assert.equal(t.inss.brackets[0].upTo, t.minimumWage.monthly, 'first INSS bracket = minimum wage');
    assert.equal(t.inss.brackets.at(-1).upTo, t.inss.ceiling, 'last INSS bracket = ceiling');
    assert.equal(t.unemploymentInsurance.minimum, t.minimumWage.monthly);
    assert.equal(
      roundTo(t.irrf.brackets[0].upTo * 0.25),
      t.irrf.simplifiedDeduction,
      'simplified = 25% of the exempt bracket'
    );
    for (let i = 1; i < t.inss.brackets.length; i++) assert.ok(t.inss.brackets[i].upTo > t.inss.brackets[i - 1].upTo);
    // the income tax table is continuous: at the bracket limits the two formulas give (almost) the same tax
    for (let i = 0; i < t.irrf.brackets.length - 1; i++) {
      const a = t.irrf.brackets[i];
      const b = t.irrf.brackets[i + 1];
      assert.ok(Math.abs(a.upTo * a.rate - a.deduction - (a.upTo * b.rate - b.deduction)) < 0.02);
    }
  }
  assert.equal(t26.minimumWage.monthly, 1621);
  assert.equal(t27.minimumWage.monthly, 1743);
  assert.equal(t26.provisional, false);
  assert.equal(t27.provisional, true);
  assert.equal(provisionalSections(t26, ['inss', 'irrf']).length, 0);
  assert.deepEqual(
    provisionalSections(t27, ['inss', 'irrf']).map(a => a.section),
    ['inss']
  );
});
