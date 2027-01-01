import { roundTo, nonNegative } from './util.js';
import { monthlyIrrf } from './irrf.js';
import { annualClt } from './vacation.js';

/** Effective rate of the Simples Nacional (simplified tax regime): (RBT12 × nominal rate − deduction) ÷ RBT12. */
export function simplesNacional(rbt12, annex, t) {
  const table = t.simples['annex' + annex];
  if (!table) throw new Error('Unknown annex: ' + annex);
  const r = nonNegative(rbt12);
  let index = table.findIndex(f => r <= f.upTo);
  if (index < 0) index = table.length - 1;
  const f = table[index];
  const effective = r > 0 ? Math.max(0, (r * f.rate - f.deduction) / r) : table[0].rate;
  return {
    annex,
    rbt12: roundTo(r),
    bracket: index + 1,
    nominalRate: f.rate,
    deduction: f.deduction,
    effectiveRate: effective,
    aboveLimit: r > t.simples.annualLimit,
  };
}

/** Figures of the PJ side (single-partner company in the Simples) for a given pró-labore (owner's pay) and annex. */
export function pjScenario(e, t) {
  const revenue = nonNegative(e.revenue);
  const months = Math.min(12, Math.max(1, Math.floor(nonNegative(e.billedMonths) || 12)));
  const accountant = nonNegative(e.accountant);
  const others = nonNegative(e.otherCosts);
  const proLabore = Math.max(nonNegative(e.proLabore), t.minimumWage.monthly);
  const rbt12 = revenue * months;
  const factorR = rbt12 > 0 ? (proLabore * 12) / rbt12 : 0;
  const sn = simplesNacional(rbt12, e.annex, t);
  const annualDas = rbt12 * sn.effectiveRate;
  const proLaboreInss = roundTo(Math.min(proLabore, t.inss.ceiling) * t.simples.proLaboreInss);
  const irrf = monthlyIrrf({ income: proLabore, inss: proLaboreInss, dependents: e.dependents }, t);
  const annualFixedCosts = 12 * (accountant + others);
  const annualProfit = rbt12 - annualDas - 12 * proLabore - annualFixedCosts;
  const profitPerBilledMonth = annualProfit / months;
  const dividends = t.irrf.dividends;
  const dividendTax = dividends && profitPerBilledMonth > dividends.monthlyLimit ? annualProfit * dividends.rate : 0;
  const netProLabore = proLabore - proLaboreInss - irrf.value;
  const annualNet = 12 * netProLabore + annualProfit - dividendTax;
  return {
    annex: e.annex,
    revenue: roundTo(revenue),
    billedMonths: months,
    rbt12: roundTo(rbt12),
    factorR,
    simples: sn,
    monthlyDas: roundTo(revenue * sn.effectiveRate),
    annualDas: roundTo(annualDas),
    proLabore: roundTo(proLabore),
    proLaboreInss,
    proLaboreIrrf: irrf.value,
    netProLabore: roundTo(netProLabore),
    accountant: roundTo(accountant),
    otherCosts: roundTo(others),
    annualFixedCosts: roundTo(annualFixedCosts),
    annualProfit: roundTo(annualProfit),
    monthlyProfit: roundTo(annualProfit / 12),
    dividendTax: roundTo(dividendTax),
    annualNet: roundTo(annualNet),
    monthlyNet: roundTo(annualNet / 12),
    annualTaxes: roundTo(annualDas + 12 * (proLaboreInss + irrf.value) + dividendTax),
  };
}

/**
 * PJ side with the choice of annex.
 * activity "factor-r": services subject to factor R (payroll ÷ revenue ≥ threshold -> Annex III; otherwise Annex V).
 * activity "annex-iii": services always in Annex III.
 * Empty pró-labore = automatic: tries "minimum pró-labore" and "pró-labore that reaches factor R" and keeps the best.
 */
export function pjSide(e, t) {
  const minimum = t.minimumWage.monthly;
  const provided = nonNegative(e.proLabore) > 0;
  const revenue = nonNegative(e.revenue);
  const months = Math.min(12, Math.max(1, Math.floor(nonNegative(e.billedMonths) || 12)));
  const rbt12 = revenue * months;
  const alternatives = [];
  if (e.activity === 'annex-iii') {
    alternatives.push({
      strategy: 'annex-iii',
      ...pjScenario({ ...e, annex: 'III', proLabore: provided ? e.proLabore : minimum }, t),
    });
  } else if (provided) {
    const proLaborePay = Math.max(nonNegative(e.proLabore), minimum);
    const fr = rbt12 > 0 ? (proLaborePay * 12) / rbt12 : 0;
    alternatives.push({
      strategy: 'given',
      ...pjScenario({ ...e, annex: fr >= t.simples.factorR ? 'III' : 'V', proLabore: proLaborePay }, t),
    });
  } else {
    const factorRPay = Math.max(minimum, Math.ceil(((rbt12 * t.simples.factorR) / 12) * 100 - 1e-6) / 100);
    alternatives.push({ strategy: 'factor-r', ...pjScenario({ ...e, annex: 'III', proLabore: factorRPay }, t) });
    if (factorRPay > minimum)
      alternatives.push({ strategy: 'minimum-pro-labore', ...pjScenario({ ...e, annex: 'V', proLabore: minimum }, t) });
  }
  const best = alternatives.reduce((a, b) => (b.annualNet > a.annualNet ? b : a));
  return { best, alternatives, automaticProLabore: !provided };
}

/** CLT (formal employment) side: net pay of the year + deposited FGTS + benefits paid by the company. */
export function cltSide(e, t) {
  const annual = annualClt({ gross: e.salary, dependents: e.dependents }, t);
  const annualBenefits = roundTo(nonNegative(e.benefits) * 12);
  const annualPackage = roundTo(annual.annualNet + annual.annualFgts + annualBenefits);
  return {
    salary: roundTo(nonNegative(e.salary)),
    monthlyNet: annual.monthly.net,
    annualNet: annual.annualNet,
    netThirteenth: annual.thirteenth.net,
    netVacation: annual.vacation.net,
    annualFgts: annual.annualFgts,
    annualBenefits,
    annualPackage,
    monthlyPackage: roundTo(annualPackage / 12),
    annualTaxes: roundTo(annual.annualInss + annual.annualIrrf),
  };
}

/** CLT x PJ comparison and the PJ revenue that ties with the CLT package. */
export function cltPj(e, t) {
  const clt = cltSide({ salary: e.salary, benefits: e.benefits, dependents: e.dependents }, t);
  const pjParams = {
    revenue: e.revenue,
    billedMonths: e.billedMonths,
    activity: e.activity,
    proLabore: e.proLabore,
    accountant: e.accountant,
    otherCosts: e.otherCosts,
    dependents: e.dependents,
  };
  const pj = pjSide(pjParams, t);
  // revenue that ties (bisection): varying the revenue only makes sense with the automatic pró-labore
  let lo = 0;
  let hi = Math.max(1000, clt.monthlyPackage * 4);
  const netOf = f => pjSide({ ...pjParams, revenue: f }, t).best.annualNet;
  let guard = 0;
  while (netOf(hi) < clt.annualPackage && guard++ < 30) hi *= 2;
  for (let i = 0; i < 50; i++) {
    const middle = (lo + hi) / 2;
    if (netOf(middle) < clt.annualPackage) lo = middle;
    else hi = middle;
  }
  const annualDifference = roundTo(pj.best.annualNet - clt.annualPackage);
  return {
    year: t.year,
    clt,
    pj,
    annualDifference,
    monthlyDifference: roundTo(annualDifference / 12),
    winner: annualDifference > 0 ? 'pj' : annualDifference < 0 ? 'clt' : 'tie',
    equivalentRevenue: roundTo(Math.ceil(hi)),
    equivalentRatio: nonNegative(e.salary) > 0 ? hi / nonNegative(e.salary) : 0,
  };
}
