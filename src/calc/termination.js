import { roundTo, nonNegative } from './util.js';
import { parseDate, iso, addDays, addMonths, daysBetween, daysInMonth, isLastDayOfMonth, fullMonths } from './dates.js';
import { employeeInss } from './inss.js';
import { monthlyIrrf } from './irrf.js';

export const TERMINATION_TYPES = {
  'without-cause': 'Demissão sem justa causa',
  resignation: 'Pedido de demissão',
  'with-cause': 'Demissão por justa causa',
  agreement: 'Acordo entre empresa e empregado (art. 484-A)',
  'contract-end': 'Fim do contrato de experiência ou de prazo determinado',
  'early-by-employer': 'Contrato a prazo encerrado antes da hora pela empresa',
};

export const NOTICE_TYPES = {
  paid: 'Indenizado (a empresa paga sem você trabalhar)',
  worked: 'Trabalhado',
  'not-served': 'Não cumprido por você (a empresa desconta)',
  waived: 'Dispensado pela empresa (sem desconto)',
  none: 'Não se aplica',
};

// What each type of termination gives the right to. The percentages live in the year's table (t.fgts).
const RULES = {
  'without-cause': {
    notices: ['paid', 'worked'],
    thirteenth: true,
    proportionalVacation: true,
    penalty: 'noCausePenalty',
    withdrawal: 'total',
    insurance: true,
  },
  resignation: {
    notices: ['worked', 'not-served', 'waived'],
    thirteenth: true,
    proportionalVacation: true,
    penalty: null,
    withdrawal: 'none',
    insurance: false,
  },
  'with-cause': {
    notices: ['none'],
    thirteenth: false,
    proportionalVacation: false,
    penalty: null,
    withdrawal: 'none',
    insurance: false,
  },
  agreement: {
    notices: ['paid', 'worked'],
    thirteenth: true,
    proportionalVacation: true,
    penalty: 'agreementPenalty',
    withdrawal: 'agreement',
    insurance: false,
  },
  'contract-end': {
    notices: ['none'],
    thirteenth: true,
    proportionalVacation: true,
    penalty: null,
    withdrawal: 'total',
    insurance: false,
  },
  'early-by-employer': {
    notices: ['none'],
    thirteenth: true,
    proportionalVacation: true,
    penalty: 'noCausePenalty',
    withdrawal: 'total',
    insurance: true,
  },
};

export function allowedNotices(type) {
  return (RULES[type] || RULES['without-cause']).notices;
}

/** Proportional notice period (Law 12.506/2011): base days + an increase per full year, up to the maximum. */
export function noticePeriodDays(fullYearsOfService, t) {
  const a = t.noticePeriod;
  return Math.min(a.maxDays, a.baseDays + a.daysPerYear * Math.max(0, Math.floor(fullYearsOfService)));
}

/** Full years of service, counting the last day worked as a full day. */
export function yearsOfService(hireDate, exitDate) {
  return Math.floor(fullMonths(hireDate, addDays(exitDate, 1)) / 12);
}

/**
 * Twelfths of the 13th salary: months of the period [start, end] with at least N days of work
 * (N = t.labor.minDaysForMonth, currently 15).
 */
export function countThirteenthTwelfths(start, end, t) {
  if (end < start) return 0;
  let twelfths = 0;
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();
  for (let guard = 0; guard < 36; guard++) {
    const firstDay = new Date(Date.UTC(year, month, 1));
    if (firstDay > end) break;
    const lastDay = new Date(Date.UTC(year, month, daysInMonth(year, month)));
    const from = start > firstDay ? start : firstDay;
    const to = end < lastDay ? end : lastDay;
    if (daysBetween(from, to) + 1 >= t.labor.minDaysForMonth) twelfths++;
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
  }
  return twelfths;
}

/**
 * Twelfths of proportional vacation: full months since the last "anniversary" of the hire date,
 * plus one if the remainder is at least N days (fraction above 14 days).
 */
export function countVacationTwelfths(hireDate, end, t) {
  if (end < hireDate) return { twelfths: 0, periodStart: hireDate, fullPeriods: 0 };
  const exclusiveEnd = addDays(end, 1);
  const months = fullMonths(hireDate, exclusiveEnd);
  const fullPeriods = Math.floor(months / 12);
  const periodStart = addMonths(hireDate, fullPeriods * 12);
  const monthsInPeriod = months - fullPeriods * 12;
  const overflow = daysBetween(addMonths(hireDate, months), exclusiveEnd);
  const twelfths = Math.min(12, monthsInPeriod + (overflow >= t.labor.minDaysForMonth ? 1 : 0));
  return { twelfths, periodStart, fullPeriods };
}

/** Days of final salary in the month of departure (commercial month of 30 days). */
export function finalMonthDays(hireDate, exitDate) {
  const day = isLastDayOfMonth(exitDate) ? 30 : Math.min(30, exitDate.getUTCDate());
  const sameMonth =
    hireDate.getUTCFullYear() === exitDate.getUTCFullYear() && hireDate.getUTCMonth() === exitDate.getUTCMonth();
  const start = sameMonth ? Math.min(30, hireDate.getUTCDate()) : 1;
  return Math.max(0, day - start + 1);
}

/** How many days of notice there are, how many are paid in cash and how many extend the end of the contract. */
function countNotice(type, notice, years, t) {
  let days = 0;
  if (type === 'without-cause' || type === 'agreement') days = noticePeriodDays(years, t);
  else if (type === 'resignation') days = t.noticePeriod.baseDays;
  let paidDays = 0;
  if (notice === 'paid') paidDays = type === 'agreement' ? days * t.noticePeriod.agreementFactor : days;
  return { days, paidDays, projectedDays: Math.floor(paidDays) };
}

/** Twelfths of the 13th up to the departure and the ones added by the paid notice. */
function terminationThirteenthTwelfths(c) {
  if (!c.rule.thirteenth) return { twelfths: 0, projection: 0 };
  const januaryFirst = new Date(Date.UTC(c.exitDate.getUTCFullYear(), 0, 1));
  const start = c.hiredOn > januaryFirst ? c.hiredOn : januaryFirst;
  const twelfths = countThirteenthTwelfths(start, c.exitDate, c.t);
  return { twelfths, projection: countThirteenthTwelfths(start, c.projectedEnd, c.t) - twelfths };
}

/** Twelfths of proportional vacation up to the departure and the ones added by the paid notice. */
function terminationVacationTwelfths(c) {
  const atExit = countVacationTwelfths(c.hiredOn, c.exitDate, c.t);
  const { fullPeriods } = atExit;
  if (!c.rule.proportionalVacation) return { twelfths: 0, projection: 0, fullPeriods };
  let projection = 0;
  if (c.noticePeriod.projectedDays > 0) {
    const withProjection = countVacationTwelfths(c.hiredOn, c.projectedEnd, c.t);
    const exitTotal = fullPeriods * 12 + atExit.twelfths;
    const projectedTotal = withProjection.fullPeriods * 12 + withProjection.twelfths;
    projection = Math.max(0, projectedTotal - exitTotal);
  }
  return { twelfths: atExit.twelfths, projection, fullPeriods };
}

/** List of earnings or deductions: `add` keeps only what is greater than zero and returns the rounded amount. */
function createList() {
  const items = [];
  const add = (key, label, value, detail, subjectTo = {}) => {
    const v = roundTo(value);
    if (v > 0)
      items.push({
        key,
        label,
        value: v,
        detail,
        inss: !!subjectTo.inss,
        irrf: !!subjectTo.irrf,
        fgts: !!subjectTo.fgts,
      });
    return v;
  };
  return { items, add, total: () => roundTo(items.reduce((s, v) => s + v.value, 0)) };
}

/** Everything the company pays. */
function terminationEarnings(e, c) {
  const { salary, dailyPay, type, thirteenthTwelfths, vacationTwelfths, noticePeriod } = c;
  const { items, add, total } = createList();
  const fullySubject = { inss: true, irrf: true, fgts: true };
  const finalSalary = add(
    'finalSalary',
    'Saldo de salário',
    dailyPay * c.finalDays,
    `${c.finalDays} ${c.finalDays === 1 ? 'dia trabalhado' : 'dias trabalhados'} no mês da saída`,
    fullySubject
  );
  const paidNotice = add(
    'notice',
    type === 'agreement' ? 'Aviso prévio indenizado (metade)' : 'Aviso prévio indenizado',
    dailyPay * noticePeriod.paidDays,
    type === 'agreement'
      ? `metade de ${noticePeriod.days} dias = ${String(noticePeriod.paidDays).replace('.', ',')} dias`
      : `${noticePeriod.days} dias`,
    { fgts: true }
  );
  const thirteenth = add(
    'thirteenth',
    '13º salário proporcional',
    (salary * thirteenthTwelfths.twelfths) / 12,
    `${thirteenthTwelfths.twelfths}/12`,
    fullySubject
  );
  const thirteenthOnNotice = add(
    'thirteenthOnNotice',
    '13º sobre o aviso indenizado',
    (salary * thirteenthTwelfths.projection) / 12,
    `${thirteenthTwelfths.projection}/12`,
    fullySubject
  );

  const { regular, double } = c.accruedVacation;
  const thirdFactor = 1 + 1 / c.t.labor.vacationThirdDivisor;
  add(
    'accruedVacation',
    'Férias vencidas + 1/3',
    salary * regular * thirdFactor,
    `${regular} ${regular === 1 ? 'período' : 'períodos'} de 30 dias`
  );
  add(
    'accruedVacationDouble',
    'Férias vencidas em dobro + 1/3',
    salary * double * 2 * thirdFactor,
    `${double} ${double === 1 ? 'período' : 'períodos'} fora do prazo de concessão`
  );
  add(
    'proportionalVacation',
    'Férias proporcionais + 1/3',
    ((salary * vacationTwelfths.twelfths) / 12) * thirdFactor,
    `${vacationTwelfths.twelfths}/12`
  );
  add(
    'vacationOnNotice',
    'Férias sobre o aviso indenizado + 1/3',
    ((salary * vacationTwelfths.projection) / 12) * thirdFactor,
    `${vacationTwelfths.projection}/12`
  );

  // fixed-term contract ended early by the company (art. 479 of the CLT): half of what was left to receive
  let article479Compensation = 0;
  if (type === 'early-by-employer') {
    const remaining = Math.floor(nonNegative(e.remainingDays));
    article479Compensation = add(
      'art479',
      'Indenização do art. 479 (metade dos dias que faltavam)',
      (dailyPay * remaining) / 2,
      `${remaining} dias restantes`
    );
  }
  return {
    items,
    total: total(),
    finalSalary,
    paidNotice,
    totalThirteenth: roundTo(thirteenth + thirteenthOnNotice),
    article479Compensation,
  };
}

/** INSS and income tax (final salary and 13th, calculated separately), notice not served and 13th advance. */
function terminationDeductions(e, c, earnings) {
  const { t } = c;
  const { items, add, total } = createList();
  const finalSalaryInss = employeeInss(earnings.finalSalary, t);
  add('finalSalaryInss', 'INSS sobre o saldo de salário', finalSalaryInss.value, 'tabela progressiva');
  const thirteenthInss = employeeInss(earnings.totalThirteenth, t);
  add('thirteenthInss', 'INSS sobre o 13º', thirteenthInss.value, 'calculado em separado');
  const finalSalaryIrrf = monthlyIrrf(
    { income: earnings.finalSalary, inss: finalSalaryInss.value, dependents: e.dependents },
    t
  );
  add('finalSalaryIrrf', 'IRRF sobre o saldo de salário', finalSalaryIrrf.value, 'tabela mensal');
  const irrfRules = t.irrf.rules || {};
  const thirteenthIrrf = monthlyIrrf(
    {
      income: earnings.totalThirteenth,
      inss: thirteenthInss.value,
      dependents: e.dependents,
      allowSimplified: irrfRules.simplifiedOnThirteenth !== false,
      applyReduction: irrfRules.reductionOnThirteenth !== false,
    },
    t
  );
  add('thirteenthIrrf', 'IRRF sobre o 13º', thirteenthIrrf.value, 'tributação exclusiva');
  if (c.notice === 'not-served')
    add('noticeDeduction', 'Aviso prévio não cumprido', c.salary, `${t.noticePeriod.baseDays} dias de salário`);
  add('thirteenthAdvance', 'Adiantamento de 13º já recebido', nonNegative(e.thirteenthAdvance), 'informado por você');
  return { items, total: total(), finalSalaryInss, thirteenthInss, finalSalaryIrrf, thirteenthIrrf };
}

/** Balance (given or estimated), termination deposit, penalty and how much can be withdrawn. */
function terminationFgts(e, c, earnings) {
  const { t, rule } = c;
  const terminationBase = roundTo(earnings.finalSalary + earnings.paidNotice + earnings.totalThirteenth);
  const terminationDeposit = roundTo(terminationBase * t.fgts.rate);
  const provided =
    e.fgtsBalance !== undefined &&
    e.fgtsBalance !== null &&
    e.fgtsBalance !== '' &&
    Number.isFinite(Number(e.fgtsBalance));
  const previousBalance = provided
    ? roundTo(nonNegative(e.fgtsBalance))
    : roundTo(c.salary * t.fgts.rate * Math.max(0, c.monthsWorked - c.finalDays / 30) * (13 / 12));
  const penaltyBase = roundTo(previousBalance + terminationDeposit);
  const penaltyRate = rule.penalty ? t.fgts[rule.penalty] : 0;
  const penalty = roundTo(penaltyBase * penaltyRate);
  const withdrawalRate =
    rule.withdrawal === 'total' ? 1 : rule.withdrawal === 'agreement' ? t.fgts.agreementWithdrawal : 0;
  const balanceWithdrawal = roundTo(penaltyBase * withdrawalRate);
  return {
    previousBalance,
    estimated: !provided,
    terminationBase,
    terminationDeposit,
    penaltyBase,
    penaltyRate,
    penalty,
    withdrawalRate,
    balanceWithdrawal,
    totalWithdrawal: roundTo(balanceWithdrawal + penalty),
  };
}

function terminationAlerts(c) {
  const alerts = [];
  const { fullPeriods } = c.vacationTwelfths;
  if (fullPeriods > 0 && c.accruedVacation.regular + c.accruedVacation.double === 0) {
    alerts.push(
      `Você completou ${fullPeriods} ${fullPeriods === 1 ? 'período' : 'períodos'} de férias no contrato. Se algum deles não foi tirado, informe em "Férias vencidas" para entrar na conta.`
    );
  }
  if (c.notice === 'worked')
    alerts.push(
      'No aviso trabalhado, a data de saída deve ser o último dia do aviso: os dias trabalhados nele já entram no saldo de salário.'
    );
  if (c.type === 'agreement')
    alerts.push('No acordo você saca até 80% do FGTS e não tem direito ao seguro-desemprego.');
  return alerts;
}

/** Checks the input and gathers what every part of the calculation uses (dates, termination rule, twelfths). */
function terminationContext(e, t) {
  const salary = nonNegative(e.salary) + nonNegative(e.variablePayAverage);
  const hiredOn = parseDate(e.hireDate);
  const exitDate = parseDate(e.exitDate);
  if (!hiredOn || !exitDate) return { error: 'Informe as datas de admissão e de saída.' };
  if (exitDate < hiredOn) return { error: 'A data de saída não pode ser anterior à admissão.' };
  if (salary <= 0) return { error: 'Informe o salário bruto mensal.' };

  const type = RULES[e.type] ? e.type : 'without-cause';
  const rule = RULES[type];
  const notice = rule.notices.includes(e.notice) ? e.notice : rule.notices[0];
  const years = yearsOfService(hiredOn, exitDate);
  const noticePeriod = countNotice(type, notice, years, t);
  const c = {
    t,
    salary,
    dailyPay: salary / 30,
    hiredOn,
    exitDate,
    projectedEnd: addDays(exitDate, noticePeriod.projectedDays),
    type,
    rule,
    notice,
    noticePeriod,
    years,
    monthsWorked: fullMonths(hiredOn, addDays(exitDate, 1)),
    finalDays: finalMonthDays(hiredOn, exitDate),
    accruedVacation: {
      regular: Math.max(0, Math.floor(nonNegative(e.accruedVacationRegular))),
      double: Math.max(0, Math.floor(nonNegative(e.accruedVacationDouble))),
    },
  };
  return {
    ...c,
    thirteenthTwelfths: terminationThirteenthTwelfths(c),
    vacationTwelfths: terminationVacationTwelfths(c),
  };
}

/**
 * Termination calculation.
 * Input: salary, hireDate and exitDate ("YYYY-MM-DD", exit = last day worked), type, notice,
 * accruedVacationRegular and accruedVacationDouble (number of periods), fgtsBalance (optional),
 * dependents, thirteenthAdvance (already received in the year), remainingDays (fixed-term contract ended by the
 * company), variablePayAverage (average of overtime/commissions that is part of the earnings).
 */
export function termination(e, t) {
  const c = terminationContext(e, t);
  if (c.error) return { error: c.error };
  const earnings = terminationEarnings(e, c);
  const deductions = terminationDeductions(e, c, earnings);
  const net = roundTo(earnings.total - deductions.total);
  const fgts = terminationFgts(e, c, earnings);
  return {
    year: t.year,
    type: c.type,
    notice: c.notice,
    salary: roundTo(c.salary),
    dates: { hireDate: iso(c.hiredOn), exitDate: iso(c.exitDate), projected: iso(c.projectedEnd) },
    service: { years: c.years, months: c.monthsWorked },
    noticePeriod: c.noticePeriod,
    twelfths: {
      thirteenth: c.thirteenthTwelfths.twelfths,
      thirteenthOnNotice: c.thirteenthTwelfths.projection,
      vacation: c.vacationTwelfths.twelfths,
      vacationOnNotice: c.vacationTwelfths.projection,
      fullPeriods: c.vacationTwelfths.fullPeriods,
    },
    finalMonthDays: c.finalDays,
    earnings: earnings.items,
    deductions: deductions.items,
    finalSalaryInss: deductions.finalSalaryInss,
    thirteenthInss: deductions.thirteenthInss,
    finalSalaryIrrf: deductions.finalSalaryIrrf,
    thirteenthIrrf: deductions.thirteenthIrrf,
    article479Compensation: earnings.article479Compensation,
    totalEarnings: earnings.total,
    totalDeductions: deductions.total,
    net,
    fgts,
    unemploymentInsurance: c.rule.insurance,
    grandTotal: roundTo(net + fgts.totalWithdrawal),
    alerts: terminationAlerts(c),
  };
}
