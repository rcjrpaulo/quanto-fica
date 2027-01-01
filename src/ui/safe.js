// Input barrier: everything that comes from outside the code (page address, localStorage) goes through here
// before being used. Nothing here returns HTML; only short validated text, a number, a date or a boolean.

import { fromParam } from './params.js';

const MAX_STORED_LENGTH = 4096;
const MAX_CONSENT_LENGTH = 200;
const RE_NUMBER = /^-?[\d.,\s]{1,24}$/;
const RE_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_YEAR = /^\d{4}$/;
const TRUE_VALUES = ['1', 'true', 'on'];
const FALSE_VALUES = ['0', 'false', 'off', ''];

const hasKey = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

/** YYYY-MM-DD date that exists in the calendar (2026-02-30 is refused). */
export function isValidDate(text) {
  const m = RE_DATE.exec(String(text));
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (a < 1950 || a > 2100 || me < 1 || me > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(a, me, 0)).getUTCDate();
}

function safeCheckbox(raw) {
  if (raw === true || raw === false) return raw;
  const s = String(raw).toLowerCase();
  if (TRUE_VALUES.includes(s)) return true;
  if (FALSE_VALUES.includes(s)) return false;
  return undefined;
}

const numericFormat = s => s === '' || RE_NUMBER.test(s);

/** Format accepted in each text field type. A type outside this list is always refused. */
const FORMATS = {
  money: numericFormat,
  number: numericFormat,
  integer: numericFormat,
  percent: numericFormat,
  date: s => s === '' || isValidDate(s),
  select: (s, field) => (field.options || []).some(o => o.value === s),
};

/** Validates a raw value for a calculator field. Returns the accepted value or undefined (discarded). */
export function safeValue(field, raw) {
  if (raw === undefined || raw === null) return undefined;
  if (field.type === 'checkbox') return safeCheckbox(raw);
  if (typeof raw !== 'string' && typeof raw !== 'number') return undefined;
  const s = String(raw).trim();
  if (s.length > 40 || !hasKey(FORMATS, field.type)) return undefined;
  return FORMATS[field.type](s, field) ? s : undefined;
}

/**
 * Filters an object that came from outside: only the fields declared in the calculator remain, with a valid value.
 * `read(field)` returns the raw value of that field (or undefined). The result has no prototype.
 */
export function safeValues(def, read) {
  const clean = Object.create(null);
  for (const field of def.fields) {
    let raw;
    try {
      raw = read(field);
    } catch {
      raw = undefined;
    }
    const v = safeValue(field, raw);
    if (v !== undefined) clean[field.name] = v;
  }
  return clean;
}

/** Object kept as JSON, or null if the text is too long, broken or something else. */
function parseObject(text, maxLength) {
  if (typeof text !== 'string' || text.length > maxLength) return null;
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return null;
  }
  return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
}

/** Reads the text kept in localStorage for a calculator. Anything unexpected becomes {}. */
export function parseStored(text, def) {
  const obj = parseObject(text, MAX_STORED_LENGTH) || {};
  return safeValues(def, ({ name }) => (hasKey(obj, name) ? obj[name] : undefined));
}

/** Same as parseStored, for the old format, which used the names and values of the public parameters. */
export function parseLegacyInputs(text, def) {
  const obj = parseObject(text, MAX_STORED_LENGTH) || {};
  return safeValues(def, field => (hasKey(obj, field.param) ? fromParam(field, obj[field.param]) : undefined));
}

/** Reads the address parameters (?bruto=5000&ano=2027) for a calculator. */
export function readUrl(search, def) {
  let q;
  try {
    q = new URLSearchParams(String(search).slice(0, 2000));
  } catch {
    return Object.create(null);
  }
  return safeValues(def, field => (q.has(field.param) ? fromParam(field, q.get(field.param)) : undefined));
}

/** Year requested in the address: only valid if it is one of the years with a table. Otherwise, returns the default. */
export function safeYear(value, tables, defaultValue) {
  const s = String(value === null || value === undefined ? '' : value);
  return RE_YEAR.test(s) && hasKey(tables, s) ? s : String(defaultValue);
}

/** Privacy choice stored on the device: { ads, analytics }, or null if there is none or it is invalid. */
export function parseConsent(text) {
  const obj = parseObject(text, MAX_CONSENT_LENGTH);
  if (!obj || obj.v !== 2 || typeof obj.ads !== 'boolean' || typeof obj.analytics !== 'boolean') return null;
  return { ads: obj.ads, analytics: obj.analytics };
}

/** Same as parseConsent, for the old format: { v: 1, anuncios, estatisticas }. */
export function parseLegacyConsent(text) {
  const obj = parseObject(text, MAX_CONSENT_LENGTH);
  if (!obj || obj.v !== 1 || typeof obj.anuncios !== 'boolean' || typeof obj.estatisticas !== 'boolean') return null;
  return { ads: obj.anuncios, analytics: obj.estatisticas };
}

export function serializeConsent(choice) {
  return JSON.stringify({ v: 2, ads: choice.ads === true, analytics: choice.analytics === true });
}

/** Google identifiers from the configuration: only accepted in the expected format. */
export function isValidAdsenseId(id) {
  return typeof id === 'string' && /^ca-pub-\d{10,20}$/.test(id);
}

export function isValidGa4Id(id) {
  return typeof id === 'string' && /^G-[A-Z0-9]{4,20}$/.test(id);
}

/** localStorage keys that belong to this site (they all start with the prefix). */
export function siteKeys(keys, prefix) {
  return keys.filter(k => typeof k === 'string' && k.indexOf(prefix) === 0);
}
