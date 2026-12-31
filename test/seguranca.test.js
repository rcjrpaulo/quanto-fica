// Testes de segurança: entradas maliciosas vindas do endereço, do localStorage e da configuração
// não podem virar HTML, script, link perigoso nem alterar protótipos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { esc } from '../src/ui/render.js';
import { CALCULADORAS, lerValores, resultadoHtml, valoresPadrao } from '../src/ui/calculadoras.js';
import {
  valorSeguro,
  valoresSeguros,
  leSalvo,
  leEndereco,
  anoSeguro,
  dataValida,
  leConsentimento,
  gravaConsentimento,
  idAdsenseValido,
  idGa4Valido,
  chavesDoSite,
} from '../src/ui/seguro.js';
import { validaConfig, montaCsp, diretivasCsp, arquivoHeaders, securityTxt, urlHttps } from '../src/site/seguranca.js';
import { empacota } from '../scripts/build.js';
import { tabelas, t26 } from './_tabelas.js';

const PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '"><script>alert(1)</script>',
  "'><svg/onload=alert(1)>",
  'javascript:alert(1)',
  '<iframe src="javascript:alert(1)"></iframe>',
  '{{constructor.constructor("alert(1)")()}}',
  '__proto__',
  'constructor',
  '1e999',
  '-1e999',
  'NaN',
  '9'.repeat(400),
  '\u0000\u202e<b>x</b>',
  '2026-13-45',
  '../../etc/passwd',
];
const PERIGOS = [
  /<img/i,
  /<script/i,
  /<svg[^>]*onload/i,
  /<iframe/i,
  /onerror\s*=/i,
  /onload\s*=/i,
  /javascript:/i,
  /alert\(1\)/,
  /constructor\.constructor/,
];
const ctx = { t: t26, hoje: '2026-12-30', base: '/quanto-fica', tabelas };
const cfgBase = {
  nome: 'Quanto Fica',
  baseUrl: 'https://exemplo.github.io/quanto-fica',
  basePath: '/quanto-fica',
  emailContato: '',
  adsenseClient: '',
  ga4Id: '',
  afiliados: {},
  pixChave: '',
};

test('esc: escapa tudo o que pode abrir tag ou fechar atributo', () => {
  assert.equal(
    esc('<img src=x onerror="a(\'b\')">&`'),
    '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;&#96;'
  );
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(12.5), '12.5');
});

test('valorSeguro: só aceita o formato do tipo do campo', () => {
  const dinheiro = { nome: 'bruto', tipo: 'dinheiro' };
  assert.equal(valorSeguro(dinheiro, '5.000,00'), '5.000,00');
  assert.equal(valorSeguro(dinheiro, 5000), '5000');
  assert.equal(valorSeguro(dinheiro, ''), '');
  for (const p of PAYLOADS.filter(x => !/^[\d.,\s-]+$/.test(x))) assert.equal(valorSeguro(dinheiro, p), undefined, p);
  assert.equal(valorSeguro(dinheiro, '9'.repeat(400)), undefined);
  assert.equal(valorSeguro(dinheiro, { toString: () => '<b>' }), undefined);
  assert.equal(valorSeguro(dinheiro, ['1']), undefined);

  const data = { nome: 'admissao', tipo: 'data' };
  assert.equal(valorSeguro(data, '2026-02-28'), '2026-02-28');
  assert.equal(valorSeguro(data, '2026-02-30'), undefined);
  assert.equal(valorSeguro(data, '2026-13-45'), undefined);
  assert.equal(valorSeguro(data, '"><svg onload=alert(1)>'), undefined);

  const sel = {
    nome: 'tipo',
    tipo: 'select',
    opcoes: [
      { valor: 'a', rotulo: 'A' },
      { valor: 'b', rotulo: 'B' },
    ],
  };
  assert.equal(valorSeguro(sel, 'b'), 'b');
  assert.equal(valorSeguro(sel, '__proto__'), undefined);
  assert.equal(valorSeguro(sel, '<img src=x onerror=alert(1)>'), undefined);

  const caixa = { nome: 'x', tipo: 'checkbox' };
  assert.equal(valorSeguro(caixa, '1'), true);
  assert.equal(valorSeguro(caixa, 'false'), false);
  assert.equal(valorSeguro(caixa, '<script>'), undefined);
  assert.equal(valorSeguro({ nome: 'y', tipo: 'desconhecido' }, 'abc'), undefined);
});

test('dataValida e anoSeguro', () => {
  assert.equal(dataValida('2024-02-29'), true);
  assert.equal(dataValida('2025-02-29'), false);
  assert.equal(dataValida('1800-01-01'), false);
  assert.equal(dataValida('2026-1-1'), false);
  assert.equal(anoSeguro('2027', tabelas, 2026), '2027');
  assert.equal(anoSeguro('__proto__', tabelas, 2026), '2026');
  assert.equal(anoSeguro('constructor', tabelas, 2026), '2026');
  assert.equal(anoSeguro('1999', tabelas, 2026), '2026');
  assert.equal(anoSeguro(null, tabelas, 2026), '2026');
  assert.equal(anoSeguro('2027<script>', tabelas, 2026), '2026');
});

test('leEndereco: parâmetros maliciosos são descartados, os válidos ficam', () => {
  const def = CALCULADORAS['rescisao'];
  const q =
    '?salario=4500&tipo=' +
    encodeURIComponent('<img src=x onerror=alert(1)>') +
    '&admissao=' +
    encodeURIComponent('"><script>alert(1)</script>') +
    '&saida=2026-10-20&__proto__=1&constructor=2&naoexiste=3';
  const v = leEndereco(q, def);
  assert.equal(Object.getPrototypeOf(v), null);
  assert.deepEqual({ ...v }, { salario: '4500', saida: '2026-10-20' });
  assert.equal({}.polluted, undefined);
});

test('leSalvo: JSON hostil não polui protótipos nem passa texto livre', () => {
  const def = CALCULADORAS['salario-liquido'];
  const hostil =
    '{"bruto":"<img src=x onerror=alert(1)>","dependentes":"2","__proto__":{"polluted":"sim"},"constructor":{"prototype":{"polluted":"sim"}},"outro":"x"}';
  const v = leSalvo(hostil, def);
  assert.deepEqual({ ...v }, { dependentes: '2' });
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  assert.deepEqual({ ...leSalvo('não é json', def) }, {});
  assert.deepEqual({ ...leSalvo('[1,2,3]', def) }, {});
  assert.deepEqual({ ...leSalvo('"texto"', def) }, {});
  assert.deepEqual({ ...leSalvo('null', def) }, {});
  assert.deepEqual({ ...leSalvo(null, def) }, {});
  assert.deepEqual({ ...leSalvo('{"bruto":"' + '1'.repeat(5000) + '"}', def) }, {}, 'texto grande demais é ignorado');
});

test('lerValores: o que chega aos cálculos é número, booleano, data válida ou opção declarada', () => {
  for (const [slug, def] of Object.entries(CALCULADORAS)) {
    for (const p of PAYLOADS) {
      const cru = Object.fromEntries(def.campos.map(c => [c.nome, p]));
      const v = lerValores(def, cru);
      for (const c of def.campos) {
        const x = v[c.nome];
        if (c.tipo === 'checkbox') assert.equal(typeof x, 'boolean', `${slug}.${c.nome}`);
        else if (c.tipo === 'select')
          assert.ok(
            c.opcoes.some(o => o.valor === x),
            `${slug}.${c.nome} = ${x}`
          );
        else if (c.tipo === 'data') assert.ok(x === '' || dataValida(x), `${slug}.${c.nome} = ${x}`);
        else
          assert.ok(
            x === '' || (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e12),
            `${slug}.${c.nome} = ${x}`
          );
      }
    }
  }
});

test('resultadoHtml: nenhum payload aparece no HTML de nenhuma calculadora', () => {
  let conferidos = 0;
  for (const [slug, def] of Object.entries(CALCULADORAS)) {
    const padrao = valoresPadrao(def, ctx);
    for (const p of PAYLOADS) {
      // todos os campos de uma vez
      const tudo = Object.fromEntries(def.campos.map(c => [c.nome, p]));
      // e um campo por vez, com os demais no padrão
      const casos = [tudo, ...def.campos.map(c => ({ ...padrao, [c.nome]: p }))];
      for (const cru of casos) {
        let html;
        try {
          html = resultadoHtml(slug, cru, t26, ctx);
        } catch (e) {
          continue; // erro de cálculo vira a mensagem fixa de erro no navegador; não há HTML do payload
        }
        assert.equal(typeof html, 'string');
        for (const re of PERIGOS) assert.ok(!re.test(html), `${slug}: payload ${p} apareceu no HTML (${re})`);
        assert.ok(
          !html.includes('NaN') && !html.includes('undefined') && !html.includes('Infinity'),
          `${slug}: valor inválido no HTML com ${p}`
        );
        conferidos++;
      }
    }
  }
  assert.ok(conferidos > 1000, `poucos casos conferidos: ${conferidos}`);
  assert.equal({}.polluted, undefined);
});

test('resultadoHtml: objeto com __proto__ ou chaves a mais não muda o resultado', () => {
  const def = CALCULADORAS['salario-liquido'];
  const limpo = resultadoHtml('salario-liquido', { ...valoresPadrao(def, ctx), bruto: '6.000,00' }, t26, ctx);
  const sujo = JSON.parse('{"bruto":"6.000,00","__proto__":{"dependentes":"9"},"extra":"<script>"}');
  assert.equal(resultadoHtml('salario-liquido', { ...valoresPadrao(def, ctx), ...sujo }, t26, ctx), limpo);
});

test('consentimento: só aceita o formato exato; nada vem aceito por padrão', () => {
  assert.equal(leConsentimento(null), null);
  assert.equal(leConsentimento(''), null);
  assert.equal(leConsentimento('sim'), null);
  assert.equal(leConsentimento('{"v":1,"anuncios":"true","estatisticas":true}'), null);
  assert.equal(leConsentimento('{"v":2,"anuncios":true,"estatisticas":true}'), null);
  assert.equal(leConsentimento('{"anuncios":true,"estatisticas":true}'), null);
  assert.equal(leConsentimento('[true,true]'), null);
  assert.deepEqual(leConsentimento('{"v":1,"anuncios":false,"estatisticas":true}'), {
    anuncios: false,
    estatisticas: true,
  });
  assert.deepEqual(
    leConsentimento(gravaConsentimento({ anuncios: 'sim', estatisticas: 1 })),
    { anuncios: false, estatisticas: false },
    'só true de verdade conta como aceite'
  );
  assert.deepEqual(leConsentimento(gravaConsentimento({ anuncios: true, estatisticas: false })), {
    anuncios: true,
    estatisticas: false,
  });
});

test('identificadores do Google e chaves do site', () => {
  assert.equal(idAdsenseValido('ca-pub-1234567890123456'), true);
  assert.equal(idAdsenseValido('ca-pub-123"><script>'), false);
  assert.equal(idAdsenseValido(undefined), false);
  assert.equal(idGa4Valido('G-ABC123DEF4'), true);
  assert.equal(idGa4Valido('G-abc&x=1'), false);
  assert.deepEqual(chavesDoSite(['qf:rescisao', 'outro:x', 'qf:privacidade', null, 'xqf:y'], 'qf:'), [
    'qf:rescisao',
    'qf:privacidade',
  ]);
});

test('urlHttps: só https, sem credenciais', () => {
  assert.equal(urlHttps('https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm'), true);
  assert.equal(urlHttps('http://exemplo.com'), false);
  assert.equal(urlHttps('javascript:alert(1)'), false);
  assert.equal(urlHttps('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(urlHttps('//exemplo.com'), false);
  assert.equal(urlHttps('https://usuario:senha@exemplo.com'), false);
  assert.equal(urlHttps(''), false);
});

test('todas as fontes citadas nas tabelas são https', () => {
  const visita = (o, caminho) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (k === 'url') assert.ok(urlHttps(v), `${caminho}.url = ${v}`);
      else visita(v, caminho + '.' + k);
    }
  };
  for (const [ano, t] of Object.entries(tabelas)) visita(t, ano);
});

test('validaConfig: recusa valores que poderiam injetar código ou links perigosos', () => {
  assert.deepEqual(validaConfig({ ...cfgBase, emailContato: 'contato@exemplo.com.br' }), []);
  assert.equal(validaConfig(cfgBase).length, 1, 'e-mail vazio gera aviso, não erro');
  assert.equal(
    validaConfig({ ...cfgBase, adsenseClient: 'ca-pub-1234567890123456' }).length,
    2,
    'anúncios sem e-mail: aviso reforçado'
  );
  const ruins = [
    { baseUrl: 'http://exemplo.github.io/quanto-fica' },
    { baseUrl: 'javascript:alert(1)' },
    { basePath: '/quanto-fica"><script>' },
    { basePath: '/outro' },
    { emailContato: 'a@b.com"><script>alert(1)</script>' },
    { adsenseClient: 'ca-pub-1"></script><script>alert(1)</script>' },
    { ga4Id: "G-X');alert(1);//" },
    { nome: '<script>alert(1)</script>' },
    { pixChave: '<img src=x onerror=alert(1)>' },
    { afiliados: { x: { rotulo: 'X', url: 'javascript:alert(1)' } } },
    { afiliados: { x: { rotulo: 'X', url: 'http://exemplo.com' } } },
    { adsenseSlots: { padrao: '123"><script>' } },
  ];
  for (const r of ruins) assert.throws(() => validaConfig({ ...cfgBase, ...r }), /inválido/, JSON.stringify(r));
});

test('CSP padrão: só a própria origem, sem inline e sem eval para script', () => {
  const d = diretivasCsp(cfgBase);
  assert.deepEqual(d['default-src'], ["'self'"]);
  assert.deepEqual(d['script-src'], ["'self'"]);
  assert.deepEqual(d['style-src'], ["'self'"]);
  assert.deepEqual(d['connect-src'], ["'self'"]);
  assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(d['base-uri'], ["'self'"]);
  assert.deepEqual(d['form-action'], ["'self'"]);
  assert.deepEqual(d['frame-src'], ["'none'"]);
  const csp = montaCsp(cfgBase);
  assert.ok(!/unsafe-inline|unsafe-eval/.test(csp));
  assert.ok(!/google|doubleclick|https:/.test(csp), 'sem domínios de terceiros na configuração padrão');
});

test('CSP com AdSense/GA4: domínios do Google entram só quando configurados; script continua sem inline/eval', () => {
  const soGa = diretivasCsp({ ...cfgBase, ga4Id: 'G-ABC123DEF4' });
  assert.ok(soGa['script-src'].includes('https://www.googletagmanager.com'));
  assert.ok(!soGa['script-src'].some(x => /googlesyndication/.test(x)));
  assert.deepEqual(soGa['style-src'], ["'self'"]);
  const tudo = diretivasCsp({ ...cfgBase, ga4Id: 'G-ABC123DEF4', adsenseClient: 'ca-pub-1234567890123456' });
  assert.ok(tudo['script-src'].includes('https://pagead2.googlesyndication.com'));
  assert.ok(!tudo['script-src'].some(x => /unsafe/.test(x)), 'script-src nunca recebe unsafe-inline nem unsafe-eval');
  assert.ok(tudo['frame-src'].length > 0 && !tudo['frame-src'].includes("'none'"));
  assert.deepEqual(tudo['object-src'], ["'none'"]);
});

test('_headers e security.txt', () => {
  const h = arquivoHeaders(cfgBase);
  for (const esperado of [
    'Content-Security-Policy:',
    "frame-ancestors 'none'",
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy:',
    'Strict-Transport-Security: max-age=31536000',
  ]) {
    assert.ok(h.includes(esperado), esperado);
  }
  assert.equal(
    securityTxt(cfgBase, '2026-12-30', p => 'https://exemplo.github.io/quanto-fica' + p),
    ''
  );
  const s = securityTxt(
    { ...cfgBase, emailContato: 'contato@exemplo.com.br' },
    '2026-12-30',
    p => 'https://exemplo.github.io/quanto-fica' + p
  );
  assert.match(s, /^Contact: mailto:contato@exemplo\.com\.br\n/);
  assert.match(s, /Expires: 2027-06-30T00:00:00Z/);
});

test('pacote do navegador: sem eval, sem Function, sem document.write e com um único ponto de innerHTML', () => {
  const js = empacota();
  assert.ok(!/\beval\s*\(/.test(js), 'eval');
  assert.ok(!/new\s+Function\s*\(/.test(js), 'new Function');
  assert.ok(!/document\.write/.test(js), 'document.write');
  assert.ok(!/insertAdjacentHTML|outerHTML/.test(js), 'insertAdjacentHTML/outerHTML');
  assert.equal((js.match(/\.innerHTML\s*=/g) || []).length, 1, 'innerHTML só em pinta()');
  assert.ok(
    !/import\s|export\s/.test(js.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g, '')),
    'sobrou import/export'
  );
});

test('repositório: configuração padrão sem serviços de terceiros e sem dados pessoais', () => {
  const cfg = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
  assert.equal(cfg.adsenseClient, '', 'AdSense desligado por padrão');
  assert.equal(cfg.ga4Id, '', 'GA4 desligado por padrão');
  assert.equal(cfg.pixChave, '', 'Pix desligado por padrão');
});
