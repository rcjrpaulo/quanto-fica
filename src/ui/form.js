// Connects a calculator form to the calculation: fills it in, recalculates on every change, stores what was typed
// (only on the device itself) and offers "copy link" and "clear".
//
// Security rules of this file:
//  - whatever comes from the page address or from localStorage goes through safe.js before any use;
//  - text goes to the page with textContent/value; the only place that writes HTML is paint(), which only
//    receives the result of our own templates (formatted numbers and fixed texts, with esc() on whatever is text).
import { num, parseNumber } from '../calc/util.js';
import { todayInBrazil } from '../calc/dates.js';
import { currentYear } from '../calc/tables.js';
import { CALCULATORS, defaultFor, isVisible, resultHtml } from './calculators.js';
import { error } from './render.js';
import { loadInputs, removeInputs } from './legacy-storage.js';
import { fromParam, optionParam, toParam, YEAR_PARAM } from './params.js';
import { readUrl, safeYear, safeValue } from './safe.js';
import { inputsKey, writeStorage } from './storage.js';

/* global TABLES */

/** The only place that writes HTML to the page. The HTML always comes from render.js, never from typed text. */
function paint(el, htmlFromOurTemplates) {
  el.innerHTML = htmlFromOurTemplates;
}

/** Raw value of a control. On the screen a select has the public values of its options; here they become the internal ones. */
const rawValue = (field, el) => (field.type === 'checkbox' ? el.checked : fromParam(field, el.value));

/** Raw values of the fields, as they are on the screen. */
function readForm(form, def) {
  const o = {};
  for (const c of def.fields) {
    const el = form.elements[c.param];
    if (el) o[c.name] = rawValue(c, el);
  }
  return o;
}

/** Fills in the fields. Priority: page address, then what was stored, then the default that depends on the date. */
function fillForm(form, def, { fromUrl, stored, defaultCtx }) {
  for (const c of def.fields) {
    const el = form.elements[c.param];
    if (!el) continue;
    let val;
    if (c.name in fromUrl) val = fromUrl[c.name];
    else if (c.name in stored) val = stored[c.name];
    else if (typeof c.defaultValue === 'function') val = defaultFor(c, defaultCtx);
    if (val === undefined || val === null) continue;
    if (c.type === 'checkbox') el.checked = val === true;
    else el.value = toParam(c, String(val));
  }
}

/** Hides the options that do not apply to the other fields; if the chosen one is gone, moves to the first valid one. */
function updateOptions(el, field, v) {
  let firstValid = null;
  for (const op of el.options) {
    const d = field.options.find(o => optionParam(o) === op.value);
    const ok = isVisible(d && d.showIf, v);
    op.hidden = !ok;
    op.disabled = !ok;
    if (ok && firstValid === null) firstValid = op.value;
  }
  if (el.selectedOptions[0] && el.selectedOptions[0].disabled && firstValid !== null) el.value = firstValid;
}

function updateVisibility(form, def) {
  const v = readForm(form, def);
  for (const c of def.fields) {
    const el = form.elements[c.param];
    const box = el ? el.closest('[data-field]') : null;
    if (box && c.showIf) box.hidden = !isVisible(c.showIf, v);
    if (el && c.type === 'select' && c.options.some(o => o.showIf)) updateOptions(el, c, v);
  }
}

/** Announces the result to screen readers. */
function announce(status, output) {
  if (!status) return;
  const label = output.querySelector('.result-label');
  const value = output.querySelector('.result-value');
  status.textContent = label && value ? label.textContent + ': ' + value.textContent : 'Resultado atualizado.';
}

/** Address that reopens the calculator with the same values. */
function prefilledLink(form, def, year) {
  const p = new URLSearchParams();
  const v = readForm(form, def);
  for (const c of def.fields) {
    const x = safeValue(c, v[c.name]);
    if (x === undefined || x === '' || x === false) continue;
    p.set(c.param, x === true ? '1' : toParam(c, x));
  }
  if (year !== null) p.set(YEAR_PARAM, year);
  return location.origin + location.pathname + '?' + p.toString();
}

function wireCopyButton(build) {
  const copyButton = document.getElementById('copy-link');
  if (!copyButton) return;
  const originalText = copyButton.textContent;
  copyButton.addEventListener('click', () => {
    const link = build();
    const end = ok => {
      copyButton.textContent = ok ? 'Link copiado ✓' : 'Copie: ' + link;
      setTimeout(() => (copyButton.textContent = originalText), 4000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(link).then(
        () => end(true),
        () => end(false)
      );
    else end(false);
  });
}

function wireClearButton(slug) {
  const clearButton = document.getElementById('clear');
  if (!clearButton) return;
  clearButton.addEventListener('click', () => {
    removeInputs(slug);
    location.assign(location.pathname);
  });
}

/** Formats the money fields when leaving them. */
function formatMoneyField(ev) {
  const el = ev.target;
  if (el && el.dataset && el.dataset.type === 'money' && el.value.trim()) {
    const n = parseNumber(el.value);
    if (Number.isFinite(n)) el.value = num(n);
  }
}

export function initCalculator(form) {
  const slug = form.dataset.calc;
  if (!Object.prototype.hasOwnProperty.call(CALCULATORS, slug)) return;
  const def = CALCULATORS[slug];
  const base = document.documentElement.dataset.base || '';
  const output = document.getElementById('result');
  const status = document.getElementById('status');
  const today = todayInBrazil();
  const defaultYear = currentYear(TABLES, today);
  const yearSelect = form.elements[YEAR_PARAM];
  const key = inputsKey(slug);
  const stored = loadInputs(slug, def);
  const chosenYear = () => safeYear(yearSelect.value, TABLES, defaultYear);

  if (yearSelect)
    yearSelect.value = safeYear(new URLSearchParams(location.search).get(YEAR_PARAM), TABLES, defaultYear);
  fillForm(form, def, {
    fromUrl: readUrl(location.search, def),
    stored,
    defaultCtx: { t: TABLES[defaultYear], today, base, tables: TABLES },
  });

  const recalculate = () => {
    updateVisibility(form, def);
    const year = yearSelect ? chosenYear() : String(defaultYear);
    const t = TABLES[year];
    try {
      paint(output, resultHtml(slug, readForm(form, def), t, { t, today, base, tables: TABLES }));
    } catch {
      paint(output, error('Não foi possível calcular com esses valores. Confira os campos.'));
    }
    output.dataset.ready = '1';
    output.dataset.year = year;
    announce(status, output);
  };

  let wait;
  form.addEventListener('input', ev => {
    const target = ev.target;
    const field = target && target.name ? def.fields.find(c => c.param === target.name) : null;
    if (field) {
      const v = safeValue(field, rawValue(field, target));
      if (v === undefined) delete stored[field.name];
      else stored[field.name] = v;
      writeStorage(key, JSON.stringify(stored));
    }
    clearTimeout(wait);
    wait = setTimeout(recalculate, 120);
  });
  form.addEventListener('change', recalculate);
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    clearTimeout(wait);
    recalculate();
    if (window.matchMedia('(max-width: 859px)').matches) output.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  form.addEventListener('focusout', formatMoneyField);
  wireCopyButton(() => prefilledLink(form, def, yearSelect ? chosenYear() : null));
  wireClearButton(slug);
  recalculate();
}
