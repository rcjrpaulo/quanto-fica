import { roundTo, nonNegative } from './util.js';

export const MEI_ACTIVITIES = {
  commerce: 'Comércio ou indústria',
  services: 'Prestação de serviços',
  both: 'Comércio e serviços',
};

/** Monthly amount of the MEI's DAS (single tax bill): INSS (percentage of the minimum wage) + fixed ICMS and/or ISS. */
export function meiDas(e, t) {
  const m = t.mei;
  const activity = MEI_ACTIVITIES[e.activity] ? e.activity : 'services';
  const trucker = !!e.trucker;
  const rate = trucker ? m.truckerInssRate : m.inssRate;
  const inss = roundTo(t.minimumWage.monthly * rate);
  const icms = activity === 'commerce' || activity === 'both' ? m.icms : 0;
  const iss = activity === 'services' || activity === 'both' ? m.iss : 0;
  const total = roundTo(inss + icms + iss);
  // new item of the tax reform (CBS + IBS), if the year's table has it, starting at a given month
  const newTax = m.cbsIbs || null;
  const cbsIbs = newTax ? newTax.value : 0;
  const startMonth = newTax ? newTax.fromMonth : 0;
  const totalWithCbsIbs = roundTo(total + cbsIbs);
  const monthsWithNew = newTax ? 13 - startMonth : 0;
  const annual = roundTo(total * (12 - monthsWithNew) + totalWithCbsIbs * monthsWithNew);
  return {
    year: t.year,
    activity,
    trucker,
    inssRate: rate,
    inss,
    icms,
    iss,
    total,
    cbsIbs,
    cbsIbsStartMonth: startMonth,
    totalWithCbsIbs,
    annual,
  };
}

/**
 * MEI revenue limit for the year. In the opening year the limit is proportional:
 * monthly limit × months from the opening month to December.
 */
export function meiLimit(e, t) {
  const m = t.mei;
  const trucker = !!e.trucker;
  const annualLimit = trucker ? m.truckerAnnualLimit : m.annualLimit;
  const openingMonth = Math.floor(nonNegative(e.openingMonth));
  const months = openingMonth >= 1 && openingMonth <= 12 ? 13 - openingMonth : 12;
  const monthlyLimit = trucker ? m.truckerMonthlyLimit : m.monthlyLimit;
  const limit = months === 12 ? annualLimit : roundTo(monthlyLimit * months);
  const toleranceLimit = roundTo(limit * (1 + m.tolerance));
  const billed = nonNegative(e.billed);
  let status = 'within';
  if (billed > toleranceLimit) status = 'above-tolerance';
  else if (billed > limit) status = 'within-tolerance';
  return {
    trucker,
    annualLimit,
    monthlyLimit,
    months,
    limit,
    toleranceLimit,
    billed: roundTo(billed),
    remaining: roundTo(Math.max(0, limit - billed)),
    excess: roundTo(Math.max(0, billed - limit)),
    used: limit > 0 ? billed / limit : 0,
    availableMonthlyAverage: roundTo(limit / months),
    status,
  };
}
