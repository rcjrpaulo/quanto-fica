// Site generated with fake AdSense and GA4: nothing from third parties before consent, and revoking turns everything off.
import { legacyChoice } from './legacy.js';
import { BASE, check, google, wait, openTab, ORIGIN, ready, reset } from './support.js';

const dataLayers = tab => tab.evaluate(() => (window.dataLayer || []).map(a => Array.from(a)));

async function beforeChoiceAndRefusal(tab, reg) {
  console.log('\nConsent (site generated with fake AdSense and GA4)');
  await tab.goto(`${ORIGIN}${BASE}/`, { waitUntil: 'networkidle0' });
  await wait(300);
  check('the privacy notice appears on the first visit', await tab.$eval('#consent', e => !e.hidden));
  check(
    'no option comes checked',
    (await tab.$$eval('#consent input[type="checkbox"]', els => els.length === 2 && els.every(e => !e.checked))) ===
      true
  );
  check(
    'refusing and accepting have the same prominence',
    await tab.$$eval(
      '#consent [data-action]',
      els =>
        els.length === 3 &&
        new Set(els.map(e => e.className)).size === 1 &&
        new Set(els.map(e => getComputedStyle(e).backgroundColor + getComputedStyle(e).fontSize)).size === 1
    )
  );
  check('before the choice nothing from third parties loads', reg.external.length === 0, reg.external.join(', '));
  await tab.goto(`${ORIGIN}${BASE}/salario-liquido/`, { waitUntil: 'networkidle0' });
  await ready(tab);
  check(
    'browsing without choosing stays free of third parties (the calculator works the same)',
    reg.external.length === 0 && (await tab.evaluate(() => typeof window.gtag)) === 'undefined'
  );

  await tab.click('#consent [data-action="reject"]');
  await wait(300);
  check(
    '"Recusar tudo" (refuse all) closes the notice and loads nothing',
    (await tab.$eval('#consent', e => e.hidden)) && reg.external.length === 0
  );
  await tab.reload({ waitUntil: 'networkidle0' });
  await wait(300);
  check(
    'the refusal is remembered: the notice does not come back and nothing loads',
    (await tab.$eval('#consent', e => e.hidden)) && reg.external.length === 0 && (await tab.cookies()).length === 0
  );
}

async function partialConsent(tab, reg) {
  await tab.goto(`${ORIGIN}${BASE}/privacidade/#preferencias`, { waitUntil: 'networkidle0' });
  check(
    'the footer has the link "Preferências de privacidade"',
    await tab.$$eval('footer a', els =>
      els.some(
        e =>
          e.textContent.trim() === 'Preferências de privacidade' &&
          e.getAttribute('href').endsWith('/privacidade/#preferencias')
      )
    )
  );
  await tab.click('main [data-privacy] input[name="analytics"]');
  await tab.click('main [data-privacy] [data-action="save"]');
  await wait(500);
  const g = google(reg);
  const dl = await dataLayers(tab);
  check(
    'accepting only "Estatísticas" (analytics) loads Analytics and not AdSense',
    g.ga && !g.ads,
    JSON.stringify(reg.external)
  );
  check(
    'Consent Mode v2: everything denied by default and only analytics granted',
    dl.some(
      a =>
        a[0] === 'consent' &&
        a[1] === 'default' &&
        a[2].ad_storage === 'denied' &&
        a[2].analytics_storage === 'denied' &&
        a[2].ad_user_data === 'denied' &&
        a[2].ad_personalization === 'denied'
    ) &&
      dl.some(
        a =>
          a[0] === 'consent' &&
          a[1] === 'update' &&
          a[2].analytics_storage === 'granted' &&
          a[2].ad_storage === 'denied'
      ),
    JSON.stringify(dl)
  );
}

async function fullConsentAndRevocation(tab, reg) {
  reset(reg);
  await Promise.all([
    tab.waitForNavigation({ waitUntil: 'networkidle0' }),
    tab.click('main [data-privacy] [data-action="accept"]'),
  ]);
  await wait(500);
  const g = google(reg);
  check('"Aceitar tudo" (accept all) loads Analytics and AdSense', g.ga && g.ads, JSON.stringify(reg.external));
  check(
    'only the Google domains listed in the CSP are called',
    reg.external.every(u => /^https:\/\/(www\.googletagmanager\.com|pagead2\.googlesyndication\.com)\//.test(u)),
    JSON.stringify(reg.external)
  );

  reset(reg);
  await Promise.all([
    tab.waitForNavigation({ waitUntil: 'networkidle0' }),
    tab.click('main [data-privacy] [data-action="reject"]'),
  ]);
  await wait(500);
  check(
    'revoking reloads the page without any third-party service',
    reg.external.length === 0 && (await tab.evaluate(() => typeof window.gtag)) === 'undefined',
    JSON.stringify(reg.external)
  );

  await tab.click('[data-erase-data]');
  await wait(300);
  check(
    'erasing the data removes the choice and the notice asks again',
    (await tab.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('qf:')).length)) === 0 &&
      (await tab.$eval('#consent', e => !e.hidden))
  );
  const cspMeta = await tab.$eval('meta[http-equiv="Content-Security-Policy"]', e => e.content);
  check(
    'with the services on, the CSP still has no unsafe-inline/unsafe-eval for scripts',
    /script-src [^;]*googletagmanager/.test(cspMeta) && !/script-src [^;]*unsafe/.test(cspMeta)
  );
}

export async function consentTests(browser) {
  const reg = { external: [], internal: 0, errors: [] };
  const tab = await openTab(browser, reg);
  await tab.setViewport({ width: 1280, height: 900 });
  await beforeChoiceAndRefusal(tab, reg);
  await legacyChoice(tab, reg);
  await partialConsent(tab, reg);
  await fullConsentAndRevocation(tab, reg);
  const realErrors = reg.errors.filter(e => !/Content Security Policy|Refused to/.test(e));
  check('no JavaScript error in the consent flow', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
  await tab.close();
}
