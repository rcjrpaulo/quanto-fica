// The published app.js is the junction of src/calc and src/ui made by scripts/_bundler.js. The other tests run
// the separate modules; these ones guarantee that the joined file has everything, in the right order, and works on a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { JSDOM } from 'jsdom';
import { buildBundle } from '../scripts/build.js';
import { MODULES } from '../scripts/_bundler.js';
import { CALCULATORS } from '../src/ui/calculators.js';
import { SALARY_CALCULATORS } from '../src/ui/calculators/salary.js';
import { TERMINATION_CALCULATORS } from '../src/ui/calculators/termination.js';
import { WORK_HOURS_CALCULATORS } from '../src/ui/calculators/work-hours.js';
import { SELF_EMPLOYED_CALCULATORS } from '../src/ui/calculators/pj.js';
import { FINANCE_CALCULATORS } from '../src/ui/calculators/finance.js';
import { todayInBrazil } from '../src/calc/dates.js';
import { currentYear } from '../src/calc/tables.js';
import { netSalary } from '../src/calc/salary.js';
import { brl } from '../src/calc/util.js';
import { calculatorForm } from '../src/site/form.js';
import { root } from './_site.js';
import { tables } from './_tables.js';

const read = m => readFileSync(join(root, 'src', m), 'utf8');
const imported = m =>
  [...read(m).matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)';$/gm)].map(x => posix.join(posix.dirname(m), x[1]));
/** File that only re-exports (render.js): it does not enter the bundle, the ones it gathers do. */
const onlyReexports = m =>
  !read(m)
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/^export \* from '[^']+';$/gm, '')
    .trim();
const dependencies = m => imported(m).flatMap(x => (onlyReexports(x) ? dependencies(x) : [x]));

test('bundler: the list has every module app.js reaches, each one after the ones it imports', () => {
  const reached = new Set();
  const visit = m => {
    if (reached.has(m)) return;
    reached.add(m);
    dependencies(m).forEach(visit);
  };
  visit('ui/app.js');
  assert.deepEqual([...MODULES].sort(), [...reached].sort());
  for (const m of MODULES)
    for (const d of dependencies(m)) assert.ok(MODULES.indexOf(d) < MODULES.indexOf(m), `${d} must come before ${m}`);
});

test('bundler: refuses the imports that would only break in the browser', () => {
  const bundle = code => () => buildBundle(['x.js'], () => code);
  assert.throws(bundle("import { a as b } from './a.js';\nb();\n"), /Import not accepted in the bundle in x\.js/);
  assert.throws(bundle("import './effect.js';\nimport { a } from './a.js';\n"), /Import not accepted/);
  assert.throws(bundle("import * as all from './a.js';\n"), /Import not accepted/);
  assert.doesNotThrow(bundle("import {\n  a,\n  b,\n} from './a.js';\na(b);\n"));
});

test('bundler: the joined file runs on a page and calculates the same as the module', () => {
  const today = todayInBrazil();
  const t = tables[currentYear(tables, today)];
  const def = CALCULATORS['salario-liquido'];
  const form = calculatorForm('salario-liquido', def, { t, today, base: '', tables, year: t.year }, tables);
  const dom = new JSDOM(
    `<html data-base=""><body>${form.html}<div id="result"></div><p id="status"></p></body></html>`,
    {
      url: 'https://example.com/salario-liquido/?bruto=7350',
      runScripts: 'outside-only',
    }
  );
  dom.window.eval(buildBundle());
  const { document } = dom.window;
  // jsdom may still be "loading": fires the same event the browser would fire
  document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  assert.equal(document.querySelector('#result .result-value').textContent, brl(netSalary({ gross: 7350 }, t).net));
});

test('catalog: every defined calculator appears in the list of the site', () => {
  const defined = Object.keys({
    ...SALARY_CALCULATORS,
    ...TERMINATION_CALCULATORS,
    ...WORK_HOURS_CALCULATORS,
    ...SELF_EMPLOYED_CALCULATORS,
    ...FINANCE_CALCULATORS,
  });
  assert.deepEqual(Object.keys(CALCULATORS).sort(), defined.sort());
  for (const [slug, def] of Object.entries(CALCULATORS)) assert.ok(def, slug);
});
