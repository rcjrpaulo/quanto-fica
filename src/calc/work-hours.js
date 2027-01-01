import { roundTo, nonNegative } from './util.js';

/** Monthly divisor from the weekly hours (44h -> 220; 40h -> 200; 36h -> 180). */
export function monthlyDivisor(hoursPerWeek, t) {
  return roundTo(nonNegative(hoursPerWeek) * t.labor.weeksPerMonthDivisor, 2);
}

function divisorFor(e, t) {
  const d = nonNegative(e.divisor);
  return d > 0 ? d : t.labor.monthlyDivisor;
}

/**
 * Effect of the variable pay on the paid weekly rest (DSR, descanso semanal remunerado).
 * method "sixth": one sixth of the total (two weekly rest days rule, MTE Ordinance 2.041/2026).
 * method "days": (total ÷ working days of the month) × Sundays and holidays (traditional calculation, Law 605/1949).
 */
export function dsr(total, e, t) {
  const method = e.dsrMethod === 'sixth' || e.dsrMethod === 'days' ? e.dsrMethod : t.labor.dsrMethod;
  if (method === 'sixth') return { method, value: roundTo(nonNegative(total) / t.labor.dsrWeeklyDivisor) };
  const u = nonNegative(e.workingDays);
  const value = u > 0 ? roundTo((nonNegative(total) / u) * nonNegative(e.restDays)) : 0;
  return { method: 'days', value };
}

/** Overtime at the 50% and 100% rates and its effect on the paid weekly rest (DSR). */
export function overtime(e, t) {
  const salary = nonNegative(e.salary);
  const divisor = divisorFor(e, t);
  const hourly = salary / divisor;
  const rate50 =
    e.percentage50 !== undefined && e.percentage50 !== '' && e.percentage50 !== null
      ? nonNegative(e.percentage50)
      : t.labor.overtimeRate;
  const rate100 = t.labor.overtimeRate100;
  const h50 = nonNegative(e.hours50);
  const h100 = nonNegative(e.hours100);
  const hourlyRate50 = hourly * (1 + rate50);
  const hourlyRate100 = hourly * (1 + rate100);
  const total50 = roundTo(hourlyRate50 * h50);
  const total100 = roundTo(hourlyRate100 * h100);
  const totalOvertime = roundTo(total50 + total100);
  const workingDays = nonNegative(e.workingDays);
  const restDays = nonNegative(e.restDays);
  const r = dsr(totalOvertime, e, t);
  const dsrAmount = r.value;
  return {
    salary: roundTo(salary),
    divisor,
    hourlyRate: roundTo(hourly),
    exactHourlyRate: hourly,
    premiumRate50: rate50,
    premiumRate100: rate100,
    hourlyRate50: roundTo(hourlyRate50),
    hourlyRate100: roundTo(hourlyRate100),
    hours50: h50,
    hours100: h100,
    total50,
    total100,
    totalOvertime,
    workingDays,
    restDays,
    dsrMethod: r.method,
    dsr: dsrAmount,
    total: roundTo(totalOvertime + dsrAmount),
    salaryWithOvertime: roundTo(salary + totalOvertime + dsrAmount),
  };
}

/**
 * Night shift premium of urban workers: percentage over the regular hour for work between 10 pm and 5 am.
 * The night hour lasts 52min30s, so each clock hour is worth 60/52.5 paid hours.
 */
export function nightShiftPremium(e, t) {
  const salary = nonNegative(e.salary);
  const divisor = divisorFor(e, t);
  const hourly = salary / divisor;
  const percentage =
    e.percentage !== undefined && e.percentage !== '' && e.percentage !== null
      ? nonNegative(e.percentage)
      : t.labor.nightShiftPremium;
  const clockHours = nonNegative(e.nightHours);
  const factor = e.reducedHour === false ? 1 : 60 / t.labor.nightHourMinutes;
  const paidHours = clockHours * factor;
  const additional = roundTo(hourly * percentage * paidHours);
  const workingDays = nonNegative(e.workingDays);
  const restDays = nonNegative(e.restDays);
  const r = dsr(additional, e, t);
  const dsrAmount = r.value;
  return {
    salary: roundTo(salary),
    divisor,
    hourlyRate: roundTo(hourly),
    percentage,
    clockHours,
    factor,
    paidHours: roundTo(paidHours),
    hourlyPremium: roundTo(hourly * percentage),
    additional,
    workingDays,
    restDays,
    dsrMethod: r.method,
    dsr: dsrAmount,
    total: roundTo(additional + dsrAmount),
    salaryWithPremium: roundTo(salary + additional + dsrAmount),
  };
}

/** Hourly and daily pay of a monthly-paid employee. */
export function hourlyAndDailyPay(e, t) {
  const salary = nonNegative(e.salary);
  const hoursPerWeek = nonNegative(e.hoursPerWeek) || t.labor.weeklyHours;
  const daysPerWeek = Math.min(7, Math.max(1, nonNegative(e.daysPerWeek) || 5));
  const divisor = monthlyDivisor(hoursPerWeek, t);
  const hourly = divisor > 0 ? salary / divisor : 0;
  const hoursPerDay = hoursPerWeek / daysPerWeek;
  return {
    salary: roundTo(salary),
    hoursPerWeek,
    daysPerWeek,
    divisor,
    hourlyRate: roundTo(hourly),
    dailyPay: roundTo(salary / 30),
    hoursPerDay: roundTo(hoursPerDay),
    workedDayPay: roundTo(hourly * hoursPerDay),
    minutePay: roundTo(hourly / 60, 4),
    overtimeHourlyRate50: roundTo(hourly * (1 + t.labor.overtimeRate)),
    overtimeHourlyRate100: roundTo(hourly * (1 + t.labor.overtimeRate100)),
  };
}
