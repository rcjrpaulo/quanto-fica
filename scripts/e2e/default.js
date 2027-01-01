// Site with the default configuration: results equal to those of the modules, pages, security, privacy and mobile.
import { netSalary } from '../../src/calc/salary.js';
import { termination } from '../../src/calc/termination.js';
import { thirteenthSalary } from '../../src/calc/thirteenth.js';
import { CALCULATORS } from '../../src/ui/calculators.js';
import { fromParam } from '../../src/ui/params.js';
import { legacyStorage } from './legacy.js';
import {
  BASE,
  brl,
  check,
  typeInto,
  chooseValue,
  wait,
  checkEqual,
  clean,
  openTab,
  ORIGIN,
  ready,
  t26,
  t27,
  text,
} from './support.js';

async function homeAndSearch(tab) {
  console.log('\nHome page and search');
  await tab.goto(`${ORIGIN}${BASE}/`, { waitUntil: 'networkidle0' });
  check('the home page opens with the site title', (await tab.title()).includes('Quanto Fica'));
  await tab.type('#search', 'rescis');
  const visibleCount = await tab.$$eval('[data-search]:not([hidden])', els => els.map(e => e.textContent));
  check(
    'the search filters the calculators',
    visibleCount.length >= 1 && visibleCount.length < 5 && visibleCount.some(x => /Rescisão/.test(x)),
    `${visibleCount.length} visible`
  );
  await tab.type('#home-gross', '5000');
  await Promise.all([
    tab.waitForNavigation({ waitUntil: 'networkidle0' }),
    tab.click('form.form-sheet[method="get"] button'),
  ]);
  await ready(tab);
  check(
    'the home page shortcut leads to the calculator already filled in',
    tab.url().includes(`${BASE}/salario-liquido/?bruto=5000`)
  );
  checkEqual(
    'net salary for R$ 5,000 matches the module',
    await text(tab, '#result .result-value'),
    brl(netSalary({ gross: 5000 }, t26).net)
  );
}

async function salary(tab) {
  console.log('\nNet salary');
  await tab.goto(`${ORIGIN}${BASE}/salario-liquido/`, { waitUntil: 'networkidle0' });
  await ready(tab);
  await chooseValue(tab, 'ano', '2026');
  await typeInto(tab, 'bruto', '7350');
  await typeInto(tab, 'dependentes', '2');
  await tab.click('form[data-calc] button[type="submit"]');
  await wait(250);
  let expected = netSalary({ gross: 7350, dependents: 2 }, t26);
  let all = clean(await text(tab, '#result'));
  checkEqual(
    'net pay for R$ 7,350 with 2 dependents (2026)',
    await text(tab, '#result .result-value'),
    brl(expected.net)
  );
  check(
    'the INSS and income tax shown are those of the module',
    all.includes(brl(expected.inss.value)) && all.includes(brl(expected.irrf.value)),
    `${brl(expected.inss.value)} / ${brl(expected.irrf.value)}`
  );
  check(
    'the breakdown shows each INSS bracket',
    expected.inss.brackets.every(f => all.includes(brl(f.value)))
  );
  check('the status region announces the result', clean(await text(tab, '#status')).includes(brl(expected.net)));
  await chooseValue(tab, 'ano', '2027');
  await wait(250);
  expected = netSalary({ gross: 7350, dependents: 2 }, t27);
  all = clean(await text(tab, '#result'));
  checkEqual(
    'changing the year to 2027 recalculates with the 2027 table',
    await text(tab, '#result .result-value'),
    brl(expected.net)
  );
  check('2027 shows the provisional table notice', /provis[óo]ri/i.test(all));
  await tab.reload({ waitUntil: 'networkidle0' });
  await ready(tab);
  check(
    'the typed values are kept on the device',
    clean(await tab.$eval('[name="bruto"]', e => e.value))
      .replace(/[.,]00$/, '')
      .replace('.', '') === '7350'
  );
  await Promise.all([tab.waitForNavigation({ waitUntil: 'networkidle0' }), tab.click('#clear')]);
  await ready(tab);
  check(
    '"Limpar" (clear) erases the stored values',
    (await tab.evaluate(() => localStorage.getItem('qf:inputs:salario-liquido'))) === null
  );
}

const noticeField = CALCULATORS.rescisao.fields.find(f => f.name === 'notice');

async function fullTermination(tab) {
  console.log('\nTermination');
  await tab.goto(`${ORIGIN}${BASE}/rescisao/`, { waitUntil: 'networkidle0' });
  await ready(tab);
  await chooseValue(tab, 'ano', '2026');
  await typeInto(tab, 'salario', '4500');
  await chooseValue(tab, 'admissao', '2021-03-15');
  await chooseValue(tab, 'saida', '2026-10-20');
  await chooseValue(tab, 'tipo', 'sem-justa-causa');
  await chooseValue(tab, 'aviso', 'indenizado');
  await typeInto(tab, 'saldoFgts', '18000');
  await tab.click('form[data-calc] button[type="submit"]');
  await wait(250);
  const r = termination(
    {
      salary: 4500,
      hireDate: '2021-03-15',
      exitDate: '2026-10-20',
      type: 'without-cause',
      notice: 'paid',
      fgtsBalance: 18000,
    },
    t26
  );
  const all = clean(await text(tab, '#result'));
  checkEqual(
    'termination without cause: net pay equal to the one of the module',
    await text(tab, '#result .result-value'),
    brl(r.net)
  );
  check(
    'proportional notice period, total earnings and the 40% penalty match',
    all.includes(`${r.noticePeriod.days} dias`) &&
      all.includes(brl(r.totalEarnings)) &&
      all.includes(brl(r.fgts.penalty)) &&
      all.includes(brl(r.fgts.totalWithdrawal)),
    `${r.noticePeriod.days} dias, ${brl(r.totalEarnings)}, ${brl(r.fgts.penalty)}`
  );
}

async function resignationAndAgreement(tab) {
  await chooseValue(tab, 'tipo', 'pedido-demissao');
  await wait(250);
  const currentNotice = fromParam(noticeField, await tab.$eval('[name="aviso"]', e => e.value));
  let r = termination(
    {
      salary: 4500,
      hireDate: '2021-03-15',
      exitDate: '2026-10-20',
      type: 'resignation',
      notice: currentNotice,
      fgtsBalance: 18000,
    },
    t26
  );
  checkEqual(
    'resignation: net pay equal to the one of the module',
    await text(tab, '#result .result-value'),
    brl(r.net)
  );
  check(
    'resignation does not show the 40% penalty',
    r.fgts.penalty === 0 && !/Multa de 40%/.test(clean(await text(tab, '#result')))
  );
  await chooseValue(tab, 'tipo', 'acordo');
  await chooseValue(tab, 'aviso', 'indenizado');
  await wait(250);
  r = termination(
    {
      salary: 4500,
      hireDate: '2021-03-15',
      exitDate: '2026-10-20',
      type: 'agreement',
      notice: 'paid',
      fgtsBalance: 18000,
    },
    t26
  );
  checkEqual(
    'art. 484-A agreement: net pay equal to the one of the module',
    await text(tab, '#result .result-value'),
    brl(r.net)
  );
  check(
    'agreement: 20% penalty equal to the one of the module',
    clean(await text(tab, '#result')).includes(brl(r.fgts.penalty))
  );
}

async function thirteenth(tab) {
  console.log('\n13th salary');
  await tab.goto(`${ORIGIN}${BASE}/decimo-terceiro/?salario=6500&ano=2026`, { waitUntil: 'networkidle0' });
  await ready(tab);
  const d = thirteenthSalary({ salary: 6500 }, t26);
  const all = clean(await text(tab, '#result'));
  check(
    '13th salary for R$ 6,500 through the prefilled link: installments equal to the one of the module',
    all.includes(brl(d.firstInstallment)) && all.includes(brl(d.secondInstallment)) && all.includes(brl(d.net)),
    `${brl(d.firstInstallment)} ${brl(d.secondInstallment)} ${brl(d.net)} in: ${all.slice(0, 300)}`
  );
}

async function allPages(tab) {
  console.log('\nAll calculators and main pages');
  for (const slug of Object.keys(CALCULATORS)) {
    const resp = await tab.goto(`${ORIGIN}${BASE}/${slug}/`, { waitUntil: 'networkidle0' });
    await ready(tab);
    const hasError = await tab.$('#result .notice-error');
    const txt = clean(await text(tab, '#result'));
    check(
      `${slug}: calculates without error`,
      resp.status() === 200 && !hasError && txt.length > 40 && !/NaN|undefined|Infinity/.test(txt)
    );
  }
  for (const p of [
    '/calculadoras/',
    '/guias/',
    '/guias/imposto-de-renda-na-fonte/',
    '/tabelas/',
    '/salario-liquido/5000/',
    '/salario-liquido/2027/5000/',
    '/salario-liquido/tabela/',
    '/decimo-terceiro/3000/',
    '/ferias/3000/',
    '/rescisao/3000-reais-3-anos/',
    '/rescisao/exemplos/',
    '/sobre/',
    '/contato/',
    '/privacidade/',
    '/termos/',
  ]) {
    const resp = await tab.goto(`${ORIGIN}${BASE}${p}`, { waitUntil: 'networkidle0' });
    check(`${p}: opens (200) with one h1`, resp.status() === 200 && (await tab.$$('h1')).length === 1);
  }
  const resp = await tab.goto(`${ORIGIN}${BASE}/nao-existe/`, { waitUntil: 'networkidle0' });
  check('an unknown address returns the 404 page', resp.status() === 404 && /não fechou/.test(await text(tab, 'h1')));
  await tab.goto(`${ORIGIN}${BASE}/salario-liquido/2026/5000/`, { waitUntil: 'networkidle0' });
  await wait(300);
  check(
    'the address with the current year redirects to the short address',
    tab.url() === `${ORIGIN}${BASE}/salario-liquido/5000/`,
    tab.url()
  );
}

async function maliciousInputs(tab) {
  console.log('\nSecurity: XSS and CSP');
  const xss = '<img src=x onerror="window.__xss=1">';
  await tab.goto(
    `${ORIGIN}${BASE}/salario-liquido/?bruto=${encodeURIComponent(xss)}&dependentes=${encodeURIComponent('"><script>window.__xss=1</script>')}&pensao=${encodeURIComponent('javascript:window.__xss=1')}&ano=__proto__`,
    { waitUntil: 'networkidle0' }
  );
  await ready(tab);
  await wait(200);
  check(
    'a payload in the address neither runs nor gets into the page',
    (await tab.evaluate(() => window.__xss)) === undefined &&
      (await tab.$('img[src="x"]')) === null &&
      !/onerror|<script/.test(await tab.$eval('#result', e => e.innerHTML))
  );
  check(
    'a payload in the address does not reach the fields',
    (await tab.$eval('[name="bruto"]', e => e.value)) !== xss &&
      ['2026', '2027'].includes(await tab.$eval('[name="ano"]', e => e.value))
  );
  await tab.evaluate(() => {
    localStorage.setItem(
      'qf:rescisao',
      '{"tipo":"<img src=x onerror=window.__xss=1>","admissao":"\\"><svg onload=window.__xss=1>","salario":"<script>window.__xss=1</script>","__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}}'
    );
    localStorage.setItem('qf:salario-liquido', 'this is not JSON <img src=x onerror=window.__xss=1>');
  });
  await tab.goto(`${ORIGIN}${BASE}/rescisao/`, { waitUntil: 'networkidle0' });
  await ready(tab);
  check(
    'tampered localStorage does not run, does not pollute prototypes and the calculator keeps working',
    (await tab.evaluate(() => window.__xss === undefined && {}.polluted === undefined)) &&
      (await tab.$('#result .notice-error')) === null &&
      (await tab.$('img[src="x"]')) === null
  );
  await tab.goto(`${ORIGIN}${BASE}/salario-liquido/`, { waitUntil: 'networkidle0' });
  await ready(tab);
  check(
    'garbage in localStorage is ignored',
    (await tab.evaluate(() => window.__xss)) === undefined && (await tab.$('#result .notice-error')) === null
  );
}

async function cspBlocks(tab, reg) {
  const csp = await tab.evaluate(
    () =>
      new Promise(resolve => {
        const violations = [];
        document.addEventListener('securitypolicyviolation', e => violations.push(e.violatedDirective));
        const s = document.createElement('script');
        s.textContent = 'window.__inline = 1';
        document.head.appendChild(s);
        const i = document.createElement('img');
        i.setAttribute('onerror', 'window.__handler = 1');
        i.src = 'data:image/png;base64,AAAA';
        document.body.appendChild(i);
        const e = document.createElement('script');
        e.src = 'https://example.invalid/x.js';
        document.head.appendChild(e);
        setTimeout(() => resolve({ inline: window.__inline, handler: window.__handler, violations }), 400);
      })
  );
  check(
    'the CSP blocks injected inline scripts and inline handlers',
    csp.inline === undefined && csp.handler === undefined && csp.violations.length >= 2,
    JSON.stringify(csp)
  );
  check(
    'the CSP blocks a script from another domain before any request',
    csp.violations.some(v => /script-src/.test(v)) && !reg.external.some(u => u.includes('example.invalid')),
    JSON.stringify(reg.external)
  );
  check(
    'every visited page carries the CSP in a meta tag',
    (await tab.$('meta[http-equiv="Content-Security-Policy"]')) !== null
  );
}

async function eraseData(tab) {
  console.log('\nPrivacy: erase data');
  await tab.goto(`${ORIGIN}${BASE}/privacidade/`, { waitUntil: 'networkidle0' });
  check(
    'without ads/analytics configured there is no cookie notice and no consent boxes',
    (await tab.$('#consent')) === null && (await tab.$$('[data-privacy] input')).length === 0
  );
  await tab.evaluate(() => {
    localStorage.setItem('qf:rescisao', '{"salario":"4500"}');
    localStorage.setItem('qf:ferias', '{"salario":"3000"}');
    localStorage.setItem('other-site:x', 'stays');
  });
  await tab.click('[data-erase-data]');
  const after = await tab.evaluate(() => ({
    keys: Object.keys(localStorage),
    status: document.querySelector('[data-erase-status]').textContent,
  }));
  check(
    '"Apagar meus dados deste aparelho" (erase my data) removes everything that belongs to the site and only that',
    after.keys.length === 1 && after.keys[0] === 'other-site:x' && /apagados/.test(after.status),
    JSON.stringify(after)
  );
  await tab.evaluate(() => localStorage.clear());
  check('the site does not write any cookie', (await tab.cookies()).length === 0);
}

async function mobile(tab) {
  console.log('\nMobile (320 px)');
  await tab.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true });
  for (const p of [
    '/',
    '/salario-liquido/',
    '/rescisao/',
    '/salario-liquido/5000/',
    '/guias/como-ler-o-holerite/',
    '/tabelas/',
    '/privacidade/',
  ]) {
    await tab.goto(`${ORIGIN}${BASE}${p}`, { waitUntil: 'networkidle0' });
    const overflow = await tab.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    check(`${p}: no horizontal scrolling at 320 px`, overflow <= 1, `overflow of ${overflow}px`);
  }
}

async function requestsAndErrors(tab, reg) {
  console.log('\nLGPD: requests and errors');
  const realRequests = reg.external.filter(u => !u.includes('example.invalid'));
  check(
    `no request left the site (${reg.internal} requests, all to ${ORIGIN})`,
    realRequests.length === 0,
    realRequests.slice(0, 5).join(', ')
  );
  const realErrors = reg.errors.filter(e => !/Content Security Policy|example\.invalid|__inline|Refused to/.test(e));
  check('no JavaScript error on the pages', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
}

export async function defaultTests(browser) {
  const reg = { external: [], internal: 0, errors: [] };
  const tab = await openTab(browser, reg);
  await tab.setViewport({ width: 1280, height: 900 });
  await homeAndSearch(tab);
  await salary(tab);
  await fullTermination(tab);
  await resignationAndAgreement(tab);
  await thirteenth(tab);
  await allPages(tab);
  await maliciousInputs(tab);
  await legacyStorage(tab);
  await cspBlocks(tab, reg);
  await eraseData(tab);
  await mobile(tab);
  await requestsAndErrors(tab, reg);
  await tab.close();
}
