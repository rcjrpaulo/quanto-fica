// Catalog of the calculators: form fields, how to calculate and how to render (the definitions live in
// src/ui/calculators/, one file per subject). Used by the build (generates the form and the initial example) and by
// the browser (live result).
import { parseNumber } from '../calc/util.js';
import { SALARY_CALCULATORS } from './calculators/salary.js';
import { TERMINATION_CALCULATORS } from './calculators/termination.js';
import { WORK_HOURS_CALCULATORS } from './calculators/work-hours.js';
import { SELF_EMPLOYED_CALCULATORS } from './calculators/pj.js';
import { FINANCE_CALCULATORS } from './calculators/finance.js';
import { isValidDate } from './safe.js';

const MAX_NUMBER = 1e12;

export const CATEGORIES = {
  salary: 'Salário e descontos',
  termination: 'Demissão e direitos',
  workHours: 'Jornada e horas',
  pj: 'PJ e MEI',
  finance: 'Dinheiro e juros',
};

const DEFINITIONS = {
  ...SALARY_CALCULATORS,
  ...TERMINATION_CALCULATORS,
  ...WORK_HOURS_CALCULATORS,
  ...SELF_EMPLOYED_CALCULATORS,
  ...FINANCE_CALCULATORS,
};

/** Order in which the calculators appear on the home page, in the index and in the footer. */
const ORDER = [
  'salario-liquido',
  'salario-bruto',
  'rescisao',
  'ferias',
  'decimo-terceiro',
  'hora-extra',
  'adicional-noturno',
  'valor-hora',
  'fgts',
  'seguro-desemprego',
  'inss',
  'irrf',
  'clt-x-pj',
  'mei',
  'juros-compostos',
  'financiamento-price-sac',
  'reajuste-salarial',
];

export const CALCULATORS = Object.fromEntries(ORDER.map(slug => [slug, DEFINITIONS[slug]]));

/** Default value of a field (some depend on the date and on the table). */
export function defaultFor(field, ctx) {
  return typeof field.defaultValue === 'function' ? field.defaultValue(ctx) : field.defaultValue;
}

/** Number typed by the person: only accepted if finite and of a plausible size; otherwise it becomes an empty field. */
function numberOrEmpty(x, adjust = n => n) {
  const n = parseNumber(x);
  return Number.isFinite(n) && Math.abs(n) <= MAX_NUMBER ? adjust(n) : '';
}

/** Conversion of each field type: from the form text to the value the calculation expects. */
const CONVERTERS = {
  money: x => numberOrEmpty(x),
  number: x => numberOrEmpty(x),
  integer: x => numberOrEmpty(x, Math.trunc),
  percent: x => numberOrEmpty(x, n => n / 100),
  checkbox: x => x === true || x === '1' || x === 'on' || x === 'true',
  date: x => (isValidDate(x) ? String(x) : ''),
  select: (x, field) => (field.options.some(o => o.value === String(x)) ? String(x) : field.options[0].value),
};

/**
 * Converts the raw form values (text) into the types the calculations expect.
 * It is also the validation: what comes out of here is a number, a boolean, a valid YYYY-MM-DD date or one of the
 * options declared in the field. Free text never gets through.
 */
export function parseValues(def, raw) {
  const v = {};
  const origin = raw || {};
  for (const c of def.fields) {
    const x = Object.prototype.hasOwnProperty.call(origin, c.name) ? origin[c.name] : undefined;
    const convert = CONVERTERS[c.type];
    v[c.name] = convert ? convert(x, c) : '';
  }
  return v;
}

/** Default raw values of a calculator. */
export function defaultValues(def, ctx) {
  const raw = {};
  for (const c of def.fields) {
    const p = defaultFor(c, ctx);
    raw[c.name] = c.type === 'checkbox' ? !!p : p === undefined || p === null ? '' : String(p);
  }
  return raw;
}

/** Is a field/option visible for the current values? */
export function isVisible(rule, raw) {
  return !rule || rule.in.includes(String(raw[rule.field]));
}

/** Calculates and returns the HTML of the result. */
export function resultHtml(slug, raw, t, ctx) {
  const def = CALCULATORS[slug];
  const v = parseValues(def, raw);
  const r = def.calculate(v, t, ctx);
  return def.render(r, t, ctx);
}
