// Teste de ponta a ponta com o Chrome instalado (puppeteer-core, sem baixar navegador).
// Uso: npm run e2e. Gera o site, sobe um servidor local na porta 8101 e confere, no navegador de verdade:
//  - as calculadoras preenchidas dão o mesmo resultado dos módulos de cálculo;
//  - NENHUMA requisição sai do site com a configuração padrão (LGPD);
//  - a CSP bloqueia script inline e entradas maliciosas não viram código (XSS);
//  - com AdSense/GA4 configurados (IDs fictícios), nada de terceiros carrega antes do aceite.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { caminhoDoChrome } from './_chrome.js';
import { servidor } from './serve.js';
import { brl as brlCru } from '../src/calc/util.js';
import { salarioLiquido } from '../src/calc/salario.js';
import { rescisao } from '../src/calc/rescisao.js';
import { decimoTerceiro } from '../src/calc/decimo.js';
import { CALCULADORAS } from '../src/ui/calculadoras.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.env.PORTA) || 8101;
const ORIGEM = `http://localhost:${PORTA}`;
const cfg = JSON.parse(readFileSync(join(raiz, 'site.config.json'), 'utf8'));
const BASE = cfg.basePath || '';
const t26 = JSON.parse(readFileSync(join(raiz, 'data/tabelas/2026.json'), 'utf8'));
const t27 = JSON.parse(readFileSync(join(raiz, 'data/tabelas/2027.json'), 'utf8'));
const HOJE = '2026-12-30'; // data fixa, para o teste dar o mesmo resultado em qualquer dia

const limpo = s =>
  String(s)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const brl = n => limpo(brlCru(n)); // o site usa espaço que não quebra; aqui comparamos com espaço comum
let passou = 0;
const falhas = [];
function confere(nome, condicao, detalhe = '') {
  if (condicao) {
    passou++;
    console.log('  ok  ' + nome);
  } else {
    falhas.push(nome + (detalhe ? ' — ' + detalhe : ''));
    console.log('  FALHOU  ' + nome + (detalhe ? ' — ' + detalhe : ''));
  }
}
const igual = (nome, obtido, esperado) =>
  confere(nome, limpo(obtido) === limpo(esperado), `esperado "${limpo(esperado)}", veio "${limpo(obtido)}"`);

function gera(env = {}) {
  execFileSync(process.execPath, [join(raiz, 'scripts/build.js')], {
    cwd: raiz,
    env: { ...process.env, QF_HOJE: HOJE, ...env },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

/** Abre uma aba que registra tudo o que tenta sair do site e bloqueia (nada chega a terceiros durante o teste). */
async function novaAba(navegador, registro) {
  const aba = await navegador.newPage();
  await aba.setRequestInterception(true);
  aba.on('request', req => {
    const u = req.url();
    if (u.startsWith('data:') || u.startsWith('about:') || u.startsWith('blob:')) return req.continue();
    if (new URL(u).origin !== ORIGEM) {
      registro.externas.push(u);
      return req.abort();
    }
    registro.internas++;
    return req.continue();
  });
  aba.on('pageerror', e => registro.erros.push('erro de JS: ' + e.message));
  aba.on('console', m => {
    if (m.type() === 'error' && !/net::ERR_FAILED|ERR_BLOCKED_BY_CLIENT|Failed to load resource/.test(m.text()))
      registro.erros.push('console: ' + m.text());
  });
  aba.on('dialog', async d => {
    registro.erros.push('abriu um diálogo (possível XSS): ' + d.message());
    await d.dismiss();
  });
  await aba.emulateTimezone('America/Sao_Paulo');
  return aba;
}

const pronto = aba => aba.waitForSelector('#resultado[data-pronto="1"]');
const texto = (aba, seletor) => aba.$eval(seletor, el => el.textContent);
/** Digita num campo de texto como uma pessoa faria. */
async function digita(aba, nome, valor) {
  const sel = `form[data-calc] [name="${nome}"]`;
  await aba.focus(sel);
  await aba.$eval(sel, el => el.select());
  await aba.keyboard.press('Backspace');
  if (valor !== '') await aba.type(sel, valor);
}
/** Campos de data e de escolha: define o valor e avisa o formulário, como o navegador faz. */
async function escolhe(aba, nome, valor) {
  await aba.$eval(
    `form[data-calc] [name="${nome}"]`,
    (el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    valor
  );
}
const espera = ms => new Promise(r => setTimeout(r, ms));

async function testesPadrao(navegador) {
  const reg = { externas: [], internas: 0, erros: [] };
  const aba = await novaAba(navegador, reg);
  await aba.setViewport({ width: 1280, height: 900 });

  console.log('\nInício e busca');
  await aba.goto(`${ORIGEM}${BASE}/`, { waitUntil: 'networkidle0' });
  confere('a página inicial abre com o título do site', (await aba.title()).includes('Quanto Fica'));
  await aba.type('#busca', 'rescis');
  const visiveis = await aba.$$eval('[data-busca]:not([hidden])', els => els.map(e => e.textContent));
  confere(
    'a busca filtra as calculadoras',
    visiveis.length >= 1 && visiveis.length < 5 && visiveis.some(x => /Rescisão/.test(x)),
    `${visiveis.length} visíveis`
  );
  await aba.type('#inicio-bruto', '5000');
  await Promise.all([
    aba.waitForNavigation({ waitUntil: 'networkidle0' }),
    aba.click('form.ficha[method="get"] button'),
  ]);
  await pronto(aba);
  confere(
    'o atalho da página inicial leva à calculadora já preenchida',
    aba.url().includes(`${BASE}/salario-liquido/?bruto=5000`)
  );
  igual(
    'salário líquido de R$ 5.000 confere com o módulo',
    await texto(aba, '#resultado .res-valor'),
    brl(salarioLiquido({ bruto: 5000 }, t26).liquido)
  );

  console.log('\nSalário líquido');
  await aba.goto(`${ORIGEM}${BASE}/salario-liquido/`, { waitUntil: 'networkidle0' });
  await pronto(aba);
  await escolhe(aba, 'ano', '2026');
  await digita(aba, 'bruto', '7350');
  await digita(aba, 'dependentes', '2');
  await aba.click('form[data-calc] button[type="submit"]');
  await espera(250);
  let esperado = salarioLiquido({ bruto: 7350, dependentes: 2 }, t26);
  let tudo = limpo(await texto(aba, '#resultado'));
  igual(
    'líquido de R$ 7.350 com 2 dependentes (2026)',
    await texto(aba, '#resultado .res-valor'),
    brl(esperado.liquido)
  );
  confere(
    'INSS e IR mostrados são os do módulo',
    tudo.includes(brl(esperado.inss.valor)) && tudo.includes(brl(esperado.irrf.valor)),
    `${brl(esperado.inss.valor)} / ${brl(esperado.irrf.valor)}`
  );
  confere(
    'a conta mostra cada faixa do INSS',
    esperado.inss.faixas.every(f => tudo.includes(brl(f.valor)))
  );
  confere('a região de status anuncia o resultado', limpo(await texto(aba, '#status')).includes(brl(esperado.liquido)));
  await escolhe(aba, 'ano', '2027');
  await espera(250);
  esperado = salarioLiquido({ bruto: 7350, dependentes: 2 }, t27);
  tudo = limpo(await texto(aba, '#resultado'));
  igual(
    'trocar o ano para 2027 recalcula com a tabela de 2027',
    await texto(aba, '#resultado .res-valor'),
    brl(esperado.liquido)
  );
  confere('2027 mostra o aviso de tabela provisória', /provis[óo]ri/i.test(tudo));
  await aba.reload({ waitUntil: 'networkidle0' });
  await pronto(aba);
  confere(
    'os valores digitados ficam guardados no aparelho',
    limpo(await aba.$eval('[name="bruto"]', e => e.value))
      .replace(/[.,]00$/, '')
      .replace('.', '') === '7350'
  );
  await Promise.all([aba.waitForNavigation({ waitUntil: 'networkidle0' }), aba.click('#limpar')]);
  await pronto(aba);
  confere(
    '"Limpar" apaga os valores guardados',
    (await aba.evaluate(() => localStorage.getItem('qf:salario-liquido'))) === null
  );

  console.log('\nRescisão');
  await aba.goto(`${ORIGEM}${BASE}/rescisao/`, { waitUntil: 'networkidle0' });
  await pronto(aba);
  await escolhe(aba, 'ano', '2026');
  await digita(aba, 'salario', '4500');
  await escolhe(aba, 'admissao', '2021-03-15');
  await escolhe(aba, 'saida', '2026-10-20');
  await escolhe(aba, 'tipo', 'sem-justa-causa');
  await escolhe(aba, 'aviso', 'indenizado');
  await digita(aba, 'saldoFgts', '18000');
  await aba.click('form[data-calc] button[type="submit"]');
  await espera(250);
  let r = rescisao(
    {
      salario: 4500,
      admissao: '2021-03-15',
      saida: '2026-10-20',
      tipo: 'sem-justa-causa',
      aviso: 'indenizado',
      saldoFgts: 18000,
    },
    t26
  );
  tudo = limpo(await texto(aba, '#resultado'));
  igual(
    'rescisão sem justa causa: líquido igual ao do módulo',
    await texto(aba, '#resultado .res-valor'),
    brl(r.liquido)
  );
  confere(
    'aviso prévio proporcional, total de verbas e multa de 40% conferem',
    tudo.includes(`${r.avisoPrevio.dias} dias`) &&
      tudo.includes(brl(r.totalVerbas)) &&
      tudo.includes(brl(r.fgts.multa)) &&
      tudo.includes(brl(r.fgts.totalSaque)),
    `${r.avisoPrevio.dias} dias, ${brl(r.totalVerbas)}, ${brl(r.fgts.multa)}`
  );
  await escolhe(aba, 'tipo', 'pedido-demissao');
  await espera(250);
  const avisoAtual = await aba.$eval('[name="aviso"]', e => e.value);
  r = rescisao(
    {
      salario: 4500,
      admissao: '2021-03-15',
      saida: '2026-10-20',
      tipo: 'pedido-demissao',
      aviso: avisoAtual,
      saldoFgts: 18000,
    },
    t26
  );
  igual('pedido de demissão: líquido igual ao do módulo', await texto(aba, '#resultado .res-valor'), brl(r.liquido));
  confere(
    'pedido de demissão não mostra multa de 40%',
    r.fgts.multa === 0 && !/Multa de 40%/.test(limpo(await texto(aba, '#resultado')))
  );
  await escolhe(aba, 'tipo', 'acordo');
  await escolhe(aba, 'aviso', 'indenizado');
  await espera(250);
  r = rescisao(
    {
      salario: 4500,
      admissao: '2021-03-15',
      saida: '2026-10-20',
      tipo: 'acordo',
      aviso: 'indenizado',
      saldoFgts: 18000,
    },
    t26
  );
  igual('acordo do art. 484-A: líquido igual ao do módulo', await texto(aba, '#resultado .res-valor'), brl(r.liquido));
  confere('acordo: multa de 20% igual à do módulo', limpo(await texto(aba, '#resultado')).includes(brl(r.fgts.multa)));

  console.log('\n13º salário');
  await aba.goto(`${ORIGEM}${BASE}/decimo-terceiro/?salario=6500&ano=2026`, { waitUntil: 'networkidle0' });
  await pronto(aba);
  const d = decimoTerceiro({ salario: 6500 }, t26);
  tudo = limpo(await texto(aba, '#resultado'));
  confere(
    '13º de R$ 6.500 pelo link preenchido: parcelas iguais às do módulo',
    tudo.includes(brl(d.primeira)) && tudo.includes(brl(d.segunda)) && tudo.includes(brl(d.liquido)),
    `${brl(d.primeira)} ${brl(d.segunda)} ${brl(d.liquido)} em: ${tudo.slice(0, 300)}`
  );

  console.log('\nTodas as calculadoras e páginas principais');
  for (const slug of Object.keys(CALCULADORAS)) {
    const resp = await aba.goto(`${ORIGEM}${BASE}/${slug}/`, { waitUntil: 'networkidle0' });
    await pronto(aba);
    const temErro = await aba.$('#resultado .aviso-erro');
    const txt = limpo(await texto(aba, '#resultado'));
    confere(
      `${slug}: calcula sem erro`,
      resp.status() === 200 && !temErro && txt.length > 40 && !/NaN|undefined|Infinity/.test(txt)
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
    const resp = await aba.goto(`${ORIGEM}${BASE}${p}`, { waitUntil: 'networkidle0' });
    confere(`${p}: abre (200) com um h1`, resp.status() === 200 && (await aba.$$('h1')).length === 1);
  }
  let resp = await aba.goto(`${ORIGEM}${BASE}/nao-existe/`, { waitUntil: 'networkidle0' });
  confere(
    'endereço inexistente devolve a página 404',
    resp.status() === 404 && /não fechou/.test(await texto(aba, 'h1'))
  );
  await aba.goto(`${ORIGEM}${BASE}/salario-liquido/2026/5000/`, { waitUntil: 'networkidle0' });
  await espera(300);
  confere(
    'endereço com o ano vigente redireciona para o endereço curto',
    aba.url() === `${ORIGEM}${BASE}/salario-liquido/5000/`,
    aba.url()
  );

  console.log('\nSegurança: XSS e CSP');
  const xss = '<img src=x onerror="window.__xss=1">';
  await aba.goto(
    `${ORIGEM}${BASE}/salario-liquido/?bruto=${encodeURIComponent(xss)}&dependentes=${encodeURIComponent('"><script>window.__xss=1</script>')}&pensao=${encodeURIComponent('javascript:window.__xss=1')}&ano=__proto__`,
    { waitUntil: 'networkidle0' }
  );
  await pronto(aba);
  await espera(200);
  confere(
    'payload no endereço não executa nem entra na página',
    (await aba.evaluate(() => window.__xss)) === undefined &&
      (await aba.$('img[src="x"]')) === null &&
      !/onerror|<script/.test(await aba.$eval('#resultado', e => e.innerHTML))
  );
  confere(
    'payload no endereço não chega aos campos',
    (await aba.$eval('[name="bruto"]', e => e.value)) !== xss &&
      ['2026', '2027'].includes(await aba.$eval('[name="ano"]', e => e.value))
  );
  await aba.evaluate(() => {
    localStorage.setItem(
      'qf:rescisao',
      '{"tipo":"<img src=x onerror=window.__xss=1>","admissao":"\\"><svg onload=window.__xss=1>","salario":"<script>window.__xss=1</script>","__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}}'
    );
    localStorage.setItem('qf:salario-liquido', 'isto não é JSON <img src=x onerror=window.__xss=1>');
  });
  await aba.goto(`${ORIGEM}${BASE}/rescisao/`, { waitUntil: 'networkidle0' });
  await pronto(aba);
  confere(
    'localStorage adulterado não executa, não polui protótipos e a calculadora segue funcionando',
    (await aba.evaluate(() => window.__xss === undefined && {}.polluted === undefined)) &&
      (await aba.$('#resultado .aviso-erro')) === null &&
      (await aba.$('img[src="x"]')) === null
  );
  await aba.goto(`${ORIGEM}${BASE}/salario-liquido/`, { waitUntil: 'networkidle0' });
  await pronto(aba);
  confere(
    'localStorage com lixo é ignorado',
    (await aba.evaluate(() => window.__xss)) === undefined && (await aba.$('#resultado .aviso-erro')) === null
  );
  const csp = await aba.evaluate(
    () =>
      new Promise(resolve => {
        const violacoes = [];
        document.addEventListener('securitypolicyviolation', e => violacoes.push(e.violatedDirective));
        const s = document.createElement('script');
        s.textContent = 'window.__inline = 1';
        document.head.appendChild(s);
        const i = document.createElement('img');
        i.setAttribute('onerror', 'window.__handler = 1');
        i.src = 'data:image/png;base64,AAAA';
        document.body.appendChild(i);
        const e = document.createElement('script');
        e.src = 'https://exemplo.invalid/x.js';
        document.head.appendChild(e);
        setTimeout(() => resolve({ inline: window.__inline, handler: window.__handler, violacoes }), 400);
      })
  );
  confere(
    'a CSP bloqueia script inline e manipulador inline injetados',
    csp.inline === undefined && csp.handler === undefined && csp.violacoes.length >= 2,
    JSON.stringify(csp)
  );
  confere(
    'a CSP bloqueia script de outro domínio antes de qualquer requisição',
    csp.violacoes.some(v => /script-src/.test(v)) && !reg.externas.some(u => u.includes('exemplo.invalid')),
    JSON.stringify(reg.externas)
  );
  confere(
    'todas as páginas visitadas trazem a CSP por meta',
    (await aba.$('meta[http-equiv="Content-Security-Policy"]')) !== null
  );

  console.log('\nPrivacidade: apagar dados');
  await aba.goto(`${ORIGEM}${BASE}/privacidade/`, { waitUntil: 'networkidle0' });
  confere(
    'sem anúncios/estatísticas configurados não há aviso de cookies nem caixas de aceite',
    (await aba.$('#consentimento')) === null && (await aba.$$('[data-privacidade] input')).length === 0
  );
  await aba.evaluate(() => {
    localStorage.setItem('qf:rescisao', '{"salario":"4500"}');
    localStorage.setItem('qf:ferias', '{"salario":"3000"}');
    localStorage.setItem('outro-site:x', 'fica');
  });
  await aba.click('[data-apagar-dados]');
  const depois = await aba.evaluate(() => ({
    chaves: Object.keys(localStorage),
    status: document.querySelector('[data-apagar-status]').textContent,
  }));
  confere(
    '"Apagar meus dados deste aparelho" remove tudo o que é do site e só isso',
    depois.chaves.length === 1 && depois.chaves[0] === 'outro-site:x' && /apagados/.test(depois.status),
    JSON.stringify(depois)
  );
  await aba.evaluate(() => localStorage.clear());
  confere('o site não grava nenhum cookie', (await aba.cookies()).length === 0);

  console.log('\nCelular (320 px)');
  await aba.setViewport({ width: 320, height: 640, isMobile: true, hasTouch: true });
  for (const p of [
    '/',
    '/salario-liquido/',
    '/rescisao/',
    '/salario-liquido/5000/',
    '/guias/como-ler-o-holerite/',
    '/tabelas/',
    '/privacidade/',
  ]) {
    await aba.goto(`${ORIGEM}${BASE}${p}`, { waitUntil: 'networkidle0' });
    const sobra = await aba.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    confere(`${p}: sem rolagem horizontal em 320 px`, sobra <= 1, `sobra de ${sobra}px`);
  }

  console.log('\nLGPD: requisições e erros');
  const reais = reg.externas.filter(u => !u.includes('exemplo.invalid'));
  confere(
    `nenhuma requisição saiu do site (${reg.internas} requisições, todas para ${ORIGEM})`,
    reais.length === 0,
    reais.slice(0, 5).join(', ')
  );
  const errosReais = reg.erros.filter(e => !/Content Security Policy|exemplo\.invalid|__inline|Refused to/.test(e));
  confere('nenhum erro de JavaScript nas páginas', errosReais.length === 0, errosReais.slice(0, 3).join(' | '));
  await aba.close();
}

async function testesConsentimento(navegador) {
  const reg = { externas: [], internas: 0, erros: [] };
  const aba = await novaAba(navegador, reg);
  await aba.setViewport({ width: 1280, height: 900 });
  const google = () => ({
    ga: reg.externas.some(u => u.includes('googletagmanager.com')),
    ads: reg.externas.some(u => u.includes('pagead2.googlesyndication.com')),
  });
  const zera = () => (reg.externas.length = 0);
  const camadas = () => aba.evaluate(() => (window.dataLayer || []).map(a => Array.from(a)));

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
  let g = google();
  let dl = await camadas();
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

  zera();
  await Promise.all([
    aba.waitForNavigation({ waitUntil: 'networkidle0' }),
    aba.click('main [data-privacidade] [data-acao="aceitar"]'),
  ]);
  await espera(500);
  g = google();
  confere('"Aceitar tudo" carrega Analytics e AdSense', g.ga && g.ads, JSON.stringify(reg.externas));
  confere(
    'só domínios do Google previstos na CSP são chamados',
    reg.externas.every(u => /^https:\/\/(www\.googletagmanager\.com|pagead2\.googlesyndication\.com)\//.test(u)),
    JSON.stringify(reg.externas)
  );

  zera();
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
  const errosReais = reg.erros.filter(e => !/Content Security Policy|Refused to/.test(e));
  confere(
    'nenhum erro de JavaScript no fluxo de consentimento',
    errosReais.length === 0,
    errosReais.slice(0, 3).join(' | ')
  );
  await aba.close();
}

// ---------- execução ----------
let srv;
let navegador;
let codigo = 0;
try {
  console.log('Gerando o site (configuração padrão)…');
  gera();
  srv = await servidor({ pasta: join(raiz, 'dist'), basePath: BASE, porta: PORTA });
  navegador = await puppeteer.launch({
    executablePath: caminhoDoChrome(),
    headless: true,
    args: ['--disable-gpu', '--no-first-run', '--disable-extensions'],
  });
  await testesPadrao(navegador);
  await srv.fecha();
  srv = null;

  console.log('\nGerando o site de teste com anúncios e estatísticas configurados (IDs fictícios)…');
  gera({ QF_CONFIG: 'test/fixtures/config-consentimento.json', QF_DIST: 'dist-teste' });
  srv = await servidor({ pasta: join(raiz, 'dist-teste'), basePath: BASE, porta: PORTA });
  await testesConsentimento(navegador);
} catch (e) {
  falhas.push('erro inesperado: ' + (e && e.stack ? e.stack : e));
} finally {
  if (navegador) await navegador.close();
  if (srv) await srv.fecha();
}
console.log(`\n${passou} verificações passaram, ${falhas.length} falharam.`);
if (falhas.length) {
  for (const f of falhas) console.error(' - ' + f);
  codigo = 1;
}
process.exit(codigo);
