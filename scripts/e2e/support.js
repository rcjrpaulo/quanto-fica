// Support for the end-to-end test: scoreboard, site generation and browser gestures.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brl as rawBrl } from '../../src/calc/util.js';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PORT = Number(process.env.PORT) || 8101;
export const ORIGIN = `http://localhost:${PORT}`;
export const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
export const BASE = cfg.basePath || '';
export const t26 = JSON.parse(readFileSync(join(root, 'data/tables/2026.json'), 'utf8'));
export const t27 = JSON.parse(readFileSync(join(root, 'data/tables/2027.json'), 'utf8'));
export const TODAY = '2026-12-30'; // fixed date, so that the test gives the same result on any day

export const clean = s =>
  String(s)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
export const brl = n => clean(rawBrl(n)); // the site uses a non-breaking space; here we compare with a regular space
/** Scoreboard of the run: how many passed and the description of what failed. */
export const scoreboard = { passed: 0, failures: [] };
export function check(name, condition, detail = '') {
  if (condition) {
    scoreboard.passed++;
    console.log('  ok  ' + name);
  } else {
    scoreboard.failures.push(name + (detail ? ' — ' + detail : ''));
    console.log('  FAILED  ' + name + (detail ? ' — ' + detail : ''));
  }
}
export const checkEqual = (name, actual, expected) =>
  check(name, clean(actual) === clean(expected), `expected "${clean(expected)}", got "${clean(actual)}"`);

export function generate(env = {}) {
  execFileSync(process.execPath, [join(root, 'scripts/build.js')], {
    cwd: root,
    env: { ...process.env, QF_TODAY: TODAY, ...env },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

/** Opens a tab that records everything that tries to leave the site and blocks it (nothing reaches third parties during the test). */
export async function openTab(browser, log) {
  const tab = await browser.newPage();
  await tab.setRequestInterception(true);
  tab.on('request', req => {
    const u = req.url();
    if (u.startsWith('data:') || u.startsWith('about:') || u.startsWith('blob:')) return req.continue();
    if (new URL(u).origin !== ORIGIN) {
      log.external.push(u);
      return req.abort();
    }
    log.internal++;
    return req.continue();
  });
  tab.on('pageerror', e => log.errors.push('JS error: ' + e.message));
  tab.on('console', m => {
    if (m.type() === 'error' && !/net::ERR_FAILED|ERR_BLOCKED_BY_CLIENT|Failed to load resource/.test(m.text()))
      log.errors.push('console: ' + m.text());
  });
  tab.on('dialog', async d => {
    log.errors.push('opened a dialog (possible XSS): ' + d.message());
    await d.dismiss();
  });
  await tab.emulateTimezone('America/Sao_Paulo');
  return tab;
}

export const ready = tab => tab.waitForSelector('#result[data-ready="1"]');
export const text = (tab, selector) => tab.$eval(selector, el => el.textContent);
/** Types into a text field the way a person would. */
export async function typeInto(tab, name, value) {
  const sel = `form[data-calc] [name="${name}"]`;
  await tab.focus(sel);
  await tab.$eval(sel, el => el.select());
  await tab.keyboard.press('Backspace');
  if (value !== '') await tab.type(sel, value);
}
/** Date and choice fields: sets the value and notifies the form, as the browser does. */
export async function chooseValue(tab, name, value) {
  await tab.$eval(
    `form[data-calc] [name="${name}"]`,
    (el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value
  );
}
export const wait = ms => new Promise(r => setTimeout(r, ms));

/** Which Google services the page tried to load (the requests are blocked and recorded). */
export const google = reg => ({
  ga: reg.external.some(u => u.includes('googletagmanager.com')),
  ads: reg.external.some(u => u.includes('pagead2.googlesyndication.com')),
});
export const reset = reg => (reg.external.length = 0);
