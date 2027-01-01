// Data stored by versions of the site from before the code moved to English (see src/ui/legacy-storage.js).
import { netSalary } from '../../src/calc/salary.js';
import { BASE, brl, check, checkEqual, google, ORIGIN, ready, reset, t26, text, wait } from './support.js';

/** Inputs typed in an older version are shown and moved to the new key. */
export async function legacyStorage(tab) {
  console.log('\nData stored by older versions');
  await tab.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('qf:salario-liquido', '{"bruto":"3.000,00","dependentes":"2"}');
  });
  for (const visit of ['first', 'second']) {
    await tab.goto(`${ORIGIN}${BASE}/salario-liquido/?ano=2026`, { waitUntil: 'networkidle0' });
    await ready(tab);
    checkEqual(
      `old inputs: ${visit} visit shows the stored salary`,
      await text(tab, '#result .result-value'),
      brl(netSalary({ gross: 3000, dependents: 2 }, t26).net)
    );
  }
  checkEqual(
    'old inputs: only the new key is left',
    await tab.evaluate(() => JSON.stringify({ ...localStorage })),
    JSON.stringify({ 'qf:inputs:salario-liquido': '{"gross":"3.000,00","dependents":"2"}' })
  );
}

/** The choice made in an older version of the site is honored without asking again. */
export async function legacyChoice(tab, reg) {
  for (const [choice, loads] of [
    ['{"v":1,"anuncios":false,"estatisticas":false}', false],
    ['{"v":1,"anuncios":false,"estatisticas":true}', true],
  ]) {
    reset(reg);
    await tab.evaluate(c => {
      localStorage.clear();
      localStorage.setItem('qf:privacidade', c);
    }, choice);
    await tab.goto(`${ORIGIN}${BASE}/`, { waitUntil: 'networkidle0' });
    await wait(300);
    const keys = await tab.evaluate(() => Object.keys(localStorage).join());
    const g = google(reg);
    check(
      `old choice ${choice} is kept: no notice, ${loads ? 'only Analytics loads' : 'nothing loads'}`,
      (await tab.$eval('#consent', e => e.hidden)) && keys === 'qf:privacy' && g.ga === loads && !g.ads,
      keys + ' ' + JSON.stringify(reg.external)
    );
  }
  reset(reg);
  await tab.evaluate(() => localStorage.clear());
}
