// Site gerado com AdSense e GA4 fictícios: nada de terceiros antes do aceite, e revogar desliga tudo.
import { BASE, confere, espera, novaAba, ORIGEM, pronto } from './apoio.js';

/** Quais serviços do Google a página tentou carregar (as requisições são bloqueadas e registradas). */
const google = reg => ({
  ga: reg.externas.some(u => u.includes('googletagmanager.com')),
  ads: reg.externas.some(u => u.includes('pagead2.googlesyndication.com')),
});
const zera = reg => (reg.externas.length = 0);
const camadas = aba => aba.evaluate(() => (window.dataLayer || []).map(a => Array.from(a)));

async function antesDaEscolhaERecusa(aba, reg) {
  console.log('\nConsentimento (site gerado com AdSense e GA4 fictícios)');
  await aba.goto(`${ORIGEM}${BASE}/`, { waitUntil: 'networkidle0' });
  await espera(300);
  confere('o aviso de privacidade aparece na primeira visita', await aba.$eval('#consentimento', e => !e.hidden));
  confere(
    'nenhuma opção vem marcada',
    (await aba.$$eval(
      '#consentimento input[type="checkbox"]',
      els => els.length === 2 && els.every(e => !e.checked)
    )) === true
  );
  confere(
    'recusar e aceitar têm o mesmo destaque',
    await aba.$$eval(
      '#consentimento [data-acao]',
      els =>
        els.length === 3 &&
        new Set(els.map(e => e.className)).size === 1 &&
        new Set(els.map(e => getComputedStyle(e).backgroundColor + getComputedStyle(e).fontSize)).size === 1
    )
  );
  confere('antes da escolha nada de terceiros carrega', reg.externas.length === 0, reg.externas.join(', '));
  await aba.goto(`${ORIGEM}${BASE}/salario-liquido/`, { waitUntil: 'networkidle0' });
  await pronto(aba);
  confere(
    'navegar sem escolher continua sem terceiros (a calculadora funciona igual)',
    reg.externas.length === 0 && (await aba.evaluate(() => typeof window.gtag)) === 'undefined'
  );

  await aba.click('#consentimento [data-acao="recusar"]');
  await espera(300);
  confere(
    '"Recusar tudo" fecha o aviso e não carrega nada',
    (await aba.$eval('#consentimento', e => e.hidden)) && reg.externas.length === 0
  );
  await aba.reload({ waitUntil: 'networkidle0' });
  await espera(300);
  confere(
    'a recusa é lembrada: o aviso não volta e nada carrega',
    (await aba.$eval('#consentimento', e => e.hidden)) &&
      reg.externas.length === 0 &&
      (await aba.cookies()).length === 0
  );
}

async function aceiteParcial(aba, reg) {
  await aba.goto(`${ORIGEM}${BASE}/privacidade/#preferencias`, { waitUntil: 'networkidle0' });
  confere(
    'o rodapé tem o link "Preferências de privacidade"',
    await aba.$$eval('footer a', els =>
      els.some(
        e =>
          e.textContent.trim() === 'Preferências de privacidade' &&
          e.getAttribute('href').endsWith('/privacidade/#preferencias')
      )
    )
  );
  await aba.click('main [data-privacidade] input[name="estatisticas"]');
  await aba.click('main [data-privacidade] [data-acao="salvar"]');
  await espera(500);
  const g = google(reg);
  const dl = await camadas(aba);
  confere(
    'aceitar só "Estatísticas" carrega o Analytics e não o AdSense',
    g.ga && !g.ads,
    JSON.stringify(reg.externas)
  );
  confere(
    'Consent Mode v2: tudo negado por padrão e só estatísticas liberadas',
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

async function aceiteTotalERevogacao(aba, reg) {
  zera(reg);
  await Promise.all([
    aba.waitForNavigation({ waitUntil: 'networkidle0' }),
    aba.click('main [data-privacidade] [data-acao="aceitar"]'),
  ]);
  await espera(500);
  const g = google(reg);
  confere('"Aceitar tudo" carrega Analytics e AdSense', g.ga && g.ads, JSON.stringify(reg.externas));
  confere(
    'só domínios do Google previstos na CSP são chamados',
    reg.externas.every(u => /^https:\/\/(www\.googletagmanager\.com|pagead2\.googlesyndication\.com)\//.test(u)),
    JSON.stringify(reg.externas)
  );

  zera(reg);
  await Promise.all([
    aba.waitForNavigation({ waitUntil: 'networkidle0' }),
    aba.click('main [data-privacidade] [data-acao="recusar"]'),
  ]);
  await espera(500);
  confere(
    'revogar recarrega a página sem nenhum serviço de terceiros',
    reg.externas.length === 0 && (await aba.evaluate(() => typeof window.gtag)) === 'undefined',
    JSON.stringify(reg.externas)
  );

  await aba.click('[data-apagar-dados]');
  await espera(300);
  confere(
    'apagar os dados remove a escolha e o aviso volta a perguntar',
    (await aba.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('qf:')).length)) === 0 &&
      (await aba.$eval('#consentimento', e => !e.hidden))
  );
  const cspMeta = await aba.$eval('meta[http-equiv="Content-Security-Policy"]', e => e.content);
  confere(
    'com serviços ligados a CSP continua sem unsafe-inline/unsafe-eval para script',
    /script-src [^;]*googletagmanager/.test(cspMeta) && !/script-src [^;]*unsafe/.test(cspMeta)
  );
}

export async function testesConsentimento(navegador) {
  const reg = { externas: [], internas: 0, erros: [] };
  const aba = await novaAba(navegador, reg);
  await aba.setViewport({ width: 1280, height: 900 });
  await antesDaEscolhaERecusa(aba, reg);
  await aceiteParcial(aba, reg);
  await aceiteTotalERevogacao(aba, reg);
  const errosReais = reg.erros.filter(e => !/Content Security Policy|Refused to/.test(e));
  confere(
    'nenhum erro de JavaScript no fluxo de consentimento',
    errosReais.length === 0,
    errosReais.slice(0, 3).join(' | ')
  );
  await aba.close();
}
