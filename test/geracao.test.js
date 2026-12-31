// Testes da geração do site: build e check rodados como na linha de comando, e as peças das páginas em separado.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { JSDOM } from 'jsdom';
import { empacota, confereConteudos, confereCaminhos, copiaImagens, avisosDeTextoCurto } from '../scripts/build.js';
import * as calc from '../src/calc/index.js';
import { CALCULADORAS } from '../src/ui/calculadoras.js';
import { criaSite, cartoesCalculadoras, faqLd, faqHtml, fontesHtml } from '../src/site/layout.js';
import {
  paginaInicio,
  paginaCalculadora,
  paginasGuias,
  paginasInstitucionais,
  paginaTabelas,
} from '../src/site/paginas.js';
import { formulario } from '../src/site/form.js';
import { lerConteudo, contaPalavras } from '../src/site/conteudo.js';
import { paginasProgramaticas } from '../src/site/programaticas.js';
import { urlHttps, validaConfig } from '../src/site/seguranca.js';
import { geraSite, roda, raiz, HOJE } from './_site.js';
import { tabelas, t26, t27 } from './_tabelas.js';

const ler = p => readFileSync(join(raiz, p), 'utf8');
const cfg = JSON.parse(ler('site.config.json'));
const cfgCompleta = JSON.parse(ler('test/fixtures/config-completa.json'));
const doc = html => new JSDOM(html).window.document;
const limpo = s =>
  s
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const temporarias = [];
const temporaria = () => {
  const p = mkdtempSync(join(tmpdir(), 'quanto-fica-'));
  temporarias.push(p);
  return p;
};
let site;
let completo;
let em2027;
before(() => {
  site = geraSite('geracao');
  completo = geraSite('geracao-completa', { QF_CONFIG: 'test/fixtures/config-completa.json' });
  em2027 = geraSite('geracao-2027', { QF_HOJE: '2027-06-01' });
});
after(() => {
  for (const s of [site, completo, em2027]) s.apaga();
  for (const p of temporarias) rmSync(p, { recursive: true, force: true });
});

// ---------- build ----------

test('build: o site gerado passa no check em todas as configurações', () => {
  for (const [s, env] of [
    [site, {}],
    [completo, { QF_CONFIG: 'test/fixtures/config-completa.json' }],
    [em2027, {}],
  ]) {
    const r = roda('check.js', { QF_DIST: s.dist, ...env });
    assert.equal(r.codigo, 0, r.erros);
    assert.match(r.saida, /Tudo certo/);
  }
});

test('build: avisa que falta o e-mail de contato (LGPD) e se cala quando ele existe', () => {
  assert.match(site.saida, /tabela vigente: 2026\n/);
  assert.match(site.erros, /ATENÇÃO \(LGPD\): emailContato está vazio/);
  assert.equal(existsSync(join(site.pasta, '.well-known')), false);
  assert.equal(completo.erros, '');
  assert.match(completo.pagina('.well-known/security.txt'), /^Contact: mailto:contato@exemplo\.com\.br/);
});

test('build: a página de um salário traz a conta feita à mão', () => {
  const d = doc(site.pagina('salario-liquido/3000/index.html'));
  assert.equal(limpo(d.querySelector('.res-valor').textContent), 'R$ 2.751,40'); // 3.000 − 248,60 de INSS
  assert.equal(limpo(d.querySelector('h1').textContent), 'Salário líquido de R$ 3.000 em 2026');
});

test('build: depois da virada, o endereço curto mostra 2027 e 2026 vai para o endereço com o ano', () => {
  assert.match(em2027.saida, /tabela vigente: 2027/);
  assert.match(em2027.pagina('salario-liquido/3000/index.html'), /em 2027/);
  assert.match(em2027.pagina('salario-liquido/2026/3000/index.html'), /<h1>Salário líquido de R\$\u00a03\.000 em 2026/);
  assert.match(
    em2027.pagina('salario-liquido/2027/3000/index.html'),
    /http-equiv="refresh" content="0; url=\/quanto-fica\/salario-liquido\/3000\/"/
  );
});

test('build: nenhuma página mostra valor inválido', () => {
  const visita = pasta => {
    for (const e of readdirSync(pasta, { withFileTypes: true })) {
      const p = join(pasta, e.name);
      if (e.isDirectory()) visita(p);
      else if (e.name.endsWith('.html'))
        assert.doesNotMatch(readFileSync(p, 'utf8'), /\bNaN\b|\bundefined\b|\bInfinity\b|\{\{/, p);
    }
  };
  for (const s of [site, em2027]) visita(s.pasta);
});

test('build: só gera em pastas que começam com dist', () => {
  const r = roda('build.js', { QF_DIST: 'src' });
  assert.notEqual(r.codigo, 0);
  assert.match(r.erros, /QF_DIST precisa ser uma pasta/);
});

test('empacotador: recusa nome repetido entre módulos e import que sobrou', () => {
  const fontes = { 'a.js': 'export const x = 1;\n', 'b.js': 'const x = 2;\n', 'c.js': "import './efeito.js';\n" };
  assert.throws(() => empacota(['a.js', 'b.js'], m => fontes[m]), /Nome repetido no pacote: "x" em b\.js e a\.js/);
  assert.throws(() => empacota(['c.js'], m => fontes[m]), /Sobrou import\/export em c\.js/);
});

test('conferências do build: texto que falta, endereço repetido, imagem que falta e texto curto', () => {
  const todos = Object.fromEntries(Object.keys(CALCULADORAS).map(s => [s, {}]));
  assert.doesNotThrow(() => confereConteudos(todos));
  assert.throws(
    () => confereConteudos({ ...todos, inss: undefined }),
    /Falta o arquivo conteudo\/calculadoras\/inss\.html/
  );
  assert.throws(() => confereCaminhos([{ caminho: '/a/' }, { caminho: '/a/' }]), /Caminho repetido: \/a\//);
  const avisos = copiaImagens(join(raiz, 'pasta-que-nao-existe'), temporaria());
  assert.equal(avisos.length, 5);
  assert.match(avisos[0], /falta src\/assets\/og\.png/);
  assert.deepEqual(avisosDeTextoCurto([{ caminho: '/a/', palavras: 300 }, { caminho: '/b/' }]), []);
  assert.match(
    avisosDeTextoCurto([{ caminho: '/c/', palavras: 10 }])[0],
    /1 página\(s\) com menos de 250 palavras de texto: \/c\//
  );
});

// ---------- anúncio, Pix e afiliados ----------

test('site com tudo ligado: anúncio, Pix e afiliado aparecem onde devem, com link seguro', () => {
  const d = doc(completo.pagina('clt-x-pj/index.html'));
  assert.equal(d.querySelector('ins.adsbygoogle').dataset.adSlot, '1111111111');
  assert.equal(d.querySelector('.pix').textContent, 'doacao@exemplo.com.br');
  const links = [...d.querySelectorAll('.afiliado a')];
  assert.deepEqual(
    links.map(a => a.textContent),
    ['Contabilidade <online>', 'https://exemplo.com.br/geral']
  );
  assert.ok(links.every(a => a.rel === 'sponsored nofollow noopener noreferrer'));
  assert.equal(links[0].getAttribute('href'), 'https://exemplo.com.br/conta?a=1&b=2');
  // o primeiro afiliado só vale para as páginas dele
  assert.equal(doc(completo.pagina('ferias/index.html')).querySelectorAll('.afiliado').length, 1);
  // nos guias, o anúncio entra antes do terceiro subtítulo
  const guia = doc(completo.pagina('guias/clt-ou-pj/index.html'));
  const antes = [...guia.querySelectorAll('article h2, article .ad-slot')].map(e => e.className || e.tagName);
  assert.deepEqual(antes.slice(0, 4), ['H2', 'H2', 'ad-slot', 'H2']);
  assert.equal(guia.querySelector('.ad-slot ins').dataset.adSlot, '2222222222');
});

test('site padrão: nem anúncio, nem Pix, nem afiliado, nem aviso de cookies', () => {
  const d = doc(site.pagina('clt-x-pj/index.html'));
  assert.equal(d.querySelector('.ad-slot, .apoie, .afiliado, #consentimento'), null);
  assert.equal(d.documentElement.hasAttribute('data-ads'), false);
});

// ---------- peças ----------

const ctxDe = (ano, tabs = tabelas) => ({
  hoje: `${ano}-06-01`,
  ano,
  t: tabs[ano],
  tabelas: tabs,
  anos: calc.anosDisponiveis(tabs),
  jornada: calc.jornadaVigente(tabs[ano], `${ano}-06-01`),
});
const siteDe = (c, ctx) => {
  const s = criaSite(c, ctx, { js: 'a', css: 'b' });
  s.contexto = () => ({ ...calc, t: ctx.t, v: {} });
  return s;
};

test('com um ano só de tabela, a página inicial não compara com o ano anterior', () => {
  const s = siteDe(cfg, ctxDe(2026, { 2026: t26 }));
  const html = paginaInicio(s, []).html;
  assert.match(html, /O que mudou para 2026/);
  assert.doesNotMatch(html, /\(era /);
  const com27 = paginaInicio(siteDe(cfg, ctxDe(2026, { 2026: t26, 2027: t27 })), []).html;
  assert.match(limpo(com27), /R\$ 1\.743,00<\/b><span>Salário mínimo de 2027 \(era R\$ 1\.621,00 em 2026: \+7,53%\)/); // 1.743 ÷ 1.621 − 1
  assert.match(limpo(com27), /Novo limite de faturamento do MEI em 2027 \(era R\$ 81\.000\)/);
});

test('com um ano só de tabela, as páginas por valor não falam de outro ano', () => {
  const paginas = paginasProgramaticas(siteDe(cfg, ctxDe(2026, { 2026: t26 })));
  const p = paginas.find(x => x.caminho === '/salario-liquido/3000/');
  assert.doesNotMatch(p.html, /E em 20\d\d\?/);
});

test('faixas iguais nos dois anos e carência maior de seguro-desemprego mudam o texto das páginas por valor', () => {
  const igual = { ...structuredClone(t26), ano: 2027 };
  igual.seguroDesemprego.parcelas['1'] = [{ minMeses: 18, parcelas: 4 }];
  const paginas = paginasProgramaticas(siteDe(cfg, ctxDe(2027, { 2026: t26, 2027: igual })));
  const texto = caminho => limpo(doc(paginas.find(x => x.caminho === caminho).html).querySelector('main').textContent);
  assert.match(
    texto('/salario-liquido/3000/'),
    /rendiam R\$ 2\.751,40 líquidos, o mesmo valor\. As faixas que atingem esse salário não mudaram/
  );
  const umAno = texto('/rescisao/3000-reais-1-ano/');
  assert.match(umAno, /preciso ter pelo menos 18 meses/);
  assert.match(umAno, /Com esse tempo de trabalho não há direito na primeira solicitação/);
});

test('página de tabelas: ano sem transição de jornada e sem fonte da redução', () => {
  const t = structuredClone(t26);
  delete t.trabalho.transicao;
  delete t.irrf.fonteReducao;
  const linhas = tab =>
    [...doc(paginaTabelas(siteDe(cfg, ctxDe(2026, { 2026: tab }))).html).querySelectorAll('tr')].map(e =>
      limpo(e.textContent)
    );
  assert.ok(linhas(t).includes('Jornada semanal máxima44 horas'));
  assert.ok(linhas(t).includes('Divisor do salário-hora220'));
  assert.ok(linhas(t26).includes('Divisor do salário-hora220; 210 a partir de 16/12/2026'));
});

test('páginas por valor sem parte provisória não trazem o aviso', () => {
  const definitiva = structuredClone(t27);
  for (const k of ['inss', 'seguroDesemprego']) definitiva[k].provisorio = false;
  const paginas = paginasProgramaticas(siteDe(cfg, ctxDe(2027, { 2026: t26, 2027: definitiva })));
  const p = paginas.find(x => x.caminho === '/rescisao/3000-reais-1-ano/');
  assert.doesNotMatch(p.html, /tabela provisória/i);
});

test('sem basePath, os endereços começam na raiz; menu marca a página atual', () => {
  const s = criaSite({ ...cfg, baseUrl: 'https://exemplo.com.br/', basePath: undefined }, ctxDe(2026), {
    js: 'a',
    css: 'b',
  });
  const d = doc(s.pagina({ caminho: '/ferias/', titulo: 'T <b>', descricao: 'D', corpo: '' }));
  assert.equal(d.querySelector('link[rel="canonical"]').href, 'https://exemplo.com.br/ferias/');
  assert.equal(d.querySelector('.menu [aria-current="page"]').getAttribute('href'), '/ferias/');
  assert.equal(d.title, 'T <b> | Quanto Fica');
  assert.equal(d.querySelector('.migalhas'), null);
});

test('aviso de privacidade cita só o serviço configurado', () => {
  const pagina = c =>
    doc(
      criaSite({ ...cfg, ...c }, ctxDe(2026), { js: 'a', css: 'b' }).pagina({
        caminho: '/x/',
        titulo: 'T',
        descricao: 'D',
        corpo: '',
      })
    );
  const soGa = pagina({ ga4Id: 'G-TESTE00000' }).getElementById('consentimento');
  assert.match(soGa.textContent, /Google Analytics/);
  assert.doesNotMatch(soGa.textContent, /AdSense/);
  assert.equal(soGa.querySelector('[name="anuncios"]'), null);
  const soAds = pagina({ adsenseClient: 'ca-pub-0000000000000000' }).getElementById('consentimento');
  assert.doesNotMatch(soAds.textContent, /Analytics/);
  assert.equal(soAds.querySelector('[name="estatisticas"]'), null);
});

test('anúncio sem espaço configurado sai sem o número do espaço', () => {
  const s = criaSite({ ...cfg, adsenseClient: 'ca-pub-0000000000000000' }, ctxDe(2026), { js: 'a', css: 'b' });
  assert.doesNotMatch(s.anuncio('resultado'), /data-ad-slot/);
  assert.equal(criaSite({ ...cfg, afiliados: undefined }, ctxDe(2026), {}).afiliados('x'), '');
});

test('conteúdo mínimo: guia, calculadora e página institucional sem os campos opcionais', () => {
  const s = siteDe(cfgCompleta, ctxDe(2026));
  const guia = (slug, extra = {}) => ({
    slug,
    meta: { titulo: `Guia ${slug}`, descricao: `Descrição ${slug}`, ...extra },
    corpo: '<p>Texto</p>',
  });
  const { paginas, prontos } = paginasGuias(s, [guia('b', { guias: 'a' }), guia('a', { ordem: '1' }), guia('c')]);
  assert.deepEqual(
    prontos.map(g => g.slug),
    ['a', 'b', 'c'],
    'guia sem ordem vai para o fim'
  );
  const d = doc(paginas[0].html);
  assert.equal(d.querySelector('h1').textContent, 'Guia b');
  assert.match(d.querySelector('.selo-ano').textContent, /01\/06\/2026/);
  assert.equal(d.querySelector('.grade a').getAttribute('href'), '/quanto-fica/guias/a/');
  assert.match(doc(paginas[3].html).querySelector('.cartao span').textContent, /Descrição a/);

  const conteudo = {
    meta: { titulo: 'Juros', h1: 'Juros', resumo: 'R', descricao: 'D', guias: 'a, nao-existe' },
    corpo: '<p>x</p>',
  };
  const c = paginaCalculadora(s, 'juros-compostos', conteudo, '', prontos);
  assert.equal(c.palavras, 1);
  const dc = doc(c.html);
  assert.equal([...dc.querySelectorAll('.cartao')].filter(a => /guias/.test(a.getAttribute('href'))).length, 1);
  assert.equal(dc.querySelector('.fonte'), null, 'calculadora sem tabela do ano não cita fonte');

  const [i] = paginasInstitucionais(s, [{ slug: 'sobre', meta: { titulo: 'Sobre', descricao: 'D' }, corpo: '' }]);
  assert.equal(doc(i.html).querySelector('h1').textContent, 'Sobre');

  const inicio = doc(paginaInicio(s, prontos).html);
  assert.ok([...inicio.querySelectorAll('.cartao span')].some(e => e.textContent === 'Descrição a'));
});

test('perguntas frequentes e fontes: vazias não geram bloco; fonte sem https é recusada', () => {
  assert.equal(faqLd([]), null);
  assert.equal(faqLd(undefined), null);
  assert.equal(faqHtml(undefined), '');
  assert.equal(fontesHtml(t26, ['naoExiste']), '');
  assert.equal((fontesHtml(t26, ['inss', 'inss']).match(/<a /g) || []).length, 1, 'fonte repetida aparece uma vez');
  assert.throws(
    () => fontesHtml({ ...t26, inss: { fonte: { nome: 'X', url: 'http://exemplo.com' } } }, ['inss']),
    /não é https/
  );
  assert.equal(cartoesCalculadoras(siteDe(cfg, ctxDe(2026)), ['nao-existe']), '<ul class="grade"></ul>');
});

test('formulário: campo obrigatório, oculto, com sufixo e valor escapado', () => {
  const def = {
    campos: [
      { nome: 'a', rotulo: 'A <b>', tipo: 'inteiro', padrao: '"1"', sufixo: 'h', obrigatorio: true },
      { nome: 'b', rotulo: 'B', tipo: 'checkbox', padrao: true, mostrarSe: { campo: 'c', em: ['x'] } },
      {
        nome: 'c',
        rotulo: 'C',
        tipo: 'select',
        padrao: '2',
        opcoes: [
          { valor: '1', rotulo: 'um' },
          { valor: '2', rotulo: 'dois' },
          { valor: '3', rotulo: 'três', se: { campo: 'b', em: ['não'] } },
        ],
      },
      { nome: 'd', rotulo: 'D', tipo: 'numero', padrao: null },
    ],
  };
  const f = doc(formulario('x', def, {}, tabelas).html);
  assert.equal(f.querySelector('[name="a"]').value, '"1"');
  assert.equal(f.querySelector('[name="a"]').required, true);
  assert.equal(f.querySelector('[data-campo="b"]').hidden, true);
  assert.equal(f.querySelector('[name="b"]').checked, true);
  assert.equal(f.querySelector('[name="c"]').value, '2');
  assert.equal(f.querySelector('option[value="3"]').disabled, true);
  assert.equal(f.querySelector('[name="d"]').value, '');
  assert.equal(f.querySelector('details, [name="ano"]'), null);
});

test('leitura de conteúdo: comentário e linha sem dois-pontos no cabeçalho são ignorados', () => {
  assert.deepEqual(lerConteudo('---\n# nota: x\nsem valor\n: vazio\na: 1\n---\nx').meta, { a: '1' });
  assert.equal(contaPalavras('<script>var a = 1</script>'), 0);
});

test('configuração: endereço longo demais, afiliado que não é objeto e tipos errados são recusados', () => {
  assert.equal(urlHttps('https://exemplo.com/' + 'a'.repeat(500)), false);
  assert.equal(urlHttps(undefined), false);
  assert.throws(
    () => validaConfig({ ...cfg, afiliados: { x: 'https://exemplo.com' } }),
    /afiliados\.x: precisa ser um objeto/
  );
  assert.throws(() => validaConfig({}), /nome: texto obrigatório[\s\S]*baseUrl[\s\S]*basePath/);
  assert.throws(() => validaConfig({ ...cfg, emailContato: 5, pixChave: 5 }), /emailContato[\s\S]*pixChave/);
  assert.equal(validaConfig({ ...cfg, afiliados: undefined, adsenseSlots: undefined }).length, 1);
});

// ---------- check ----------

const CSP = "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const BASE = '/quanto-fica';
/** Página correta, com partes trocáveis para provocar um problema de cada vez. */
const pagina = (
  n,
  o = {}
) => `<!DOCTYPE html><html${o.lang ?? ' lang="pt-BR"'}><head>${o.csp ?? `<meta http-equiv="Content-Security-Policy" content="${CSP}">`}
${o.referrer ?? '<meta name="referrer" content="strict-origin-when-cross-origin">'}${o.titulo ?? `<title>Página ${n}</title>`}${o.descricao ?? `<meta name="description" content="Descrição ${n}">`}
${o.canonical ?? `<link rel="canonical" href="https://rcjrpaulo.github.io/quanto-fica/${n}/">`}${o.og ?? '<meta property="og:image" content="x"><meta name="twitter:card" content="x">'}${o.cabeca || ''}
<link rel="stylesheet" href="${BASE}/assets/site.css?v=1"><script defer src="${BASE}/assets/app.js?v=1"></script></head><body>${o.h1 ?? '<h1 id="topo">x</h1>'}${o.corpo || ''}</body></html>`;

const arquivosBons = () => ({
  'index.html': pagina('inicio', {
    corpo: `<a href="${BASE}/">i</a><a href="#topo">t</a><a href="https://rcjrpaulo.github.io/quanto-fica/404.html?x=1#topo">4</a><a href="mailto:contato@exemplo.com.br">m</a><a href="https://www.gov.br/" rel="noopener noreferrer">g</a>`,
  }),
  '404.html': pagina('404', { cabeca: '<meta name="robots" content="noindex, follow">' }),
  'sitemap.xml': '<urlset><url><loc>https://rcjrpaulo.github.io/quanto-fica/</loc></url></urlset>',
  'manifest.webmanifest': JSON.stringify({ start_url: `${BASE}/`, icons: [{ src: `${BASE}/icon-192.png` }] }),
  'assets/app.js': "const a = 'https://www.googletagmanager.com/x';",
  'assets/site.css': 'body{color:red}',
  ...Object.fromEntries(
    [
      'robots.txt',
      'favicon.svg',
      'favicon.png',
      'og.png',
      'apple-touch-icon.png',
      'icon-192.png',
      'icon-512.png',
      '_headers',
      '.nojekyll',
    ].map(a => [a, ''])
  ),
});

function confere(arquivos, env = {}) {
  const pasta = temporaria();
  for (const [nome, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(pasta, nome)), { recursive: true });
    writeFileSync(join(pasta, nome), texto);
  }
  return roda('check.js', { QF_DIST: relative(raiz, pasta), ...env });
}

test('check: site mínimo correto passa', () => {
  const r = confere(arquivosBons());
  assert.equal(r.erros, '');
  assert.equal(r.codigo, 0);
  assert.match(r.saida, /2 arquivos HTML · 1 páginas indexáveis/);
  assert.match(r.saida, /3 links internos e 1 links externos/);
});

test('check: sem site gerado, manda rodar o build', () => {
  const r = roda('check.js', { QF_DIST: 'dist-unidade-que-nao-existe' });
  assert.equal(r.codigo, 1);
  assert.match(r.erros, /Rode "npm run build" antes/);
});

test('check: acusa cada problema de segurança', () => {
  const casos = {
    'sem-csp': [{ csp: '' }, 'sem Content-Security-Policy'],
    'csp-fraca': [
      {
        csp: "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self' 'unsafe-inline' https://x.com\">",
      },
      "CSP sem object-src 'none'",
      'script-src ausente ou com unsafe-inline',
      'CSP cita domínio externo',
    ],
    'csp-sem-script': [
      { csp: '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'">' },
      'script-src ausente',
    ],
    referrer: [{ referrer: '' }, 'sem meta referrer'],
    inline: [{ corpo: '<script>alert(1)</script>' }, 'script inline'],
    fora: [{ corpo: '<script src="https://x.com/a.js"></script>' }, 'script de fora do site: https://x.com/a.js'],
    ld: [{ corpo: '<script type="application/ld+json">{x</script>' }, 'JSON-LD inválido'],
    evento: [{ corpo: '<p onclick="x()">a</p>' }, 'atributo de evento inline'],
    estilo: [
      { corpo: '<p style="color:red">a</p><style>p{}</style>' },
      'atributo style inline',
      'bloco <style> inline',
    ],
    js: [{ corpo: '<a href="javascript:alert(1)">a</a>' }, 'endereço javascript:/data:'],
    recurso: [{ corpo: '<img src="https://x.com/a.png">' }, 'recurso carregado de fora do site: https://x.com/a.png'],
    quadro: [{ corpo: '<iframe></iframe>' }, 'iframe/object/embed na página'],
    segredo: [{ corpo: 'AKIA' + 'A'.repeat(16) }, 'caminho de máquina ou segredo'],
    email: [{ corpo: 'alguem@' + 'gmail.com' }, 'e-mail pessoal no arquivo publicado'],
  };
  const bons = arquivosBons();
  for (const [n, [o]] of Object.entries(casos)) bons[`${n}/index.html`] = pagina(n, o);
  const r = confere(bons);
  assert.equal(r.codigo, 1);
  for (const [n, [, ...mensagens]] of Object.entries(casos))
    for (const m of mensagens) assert.ok(r.erros.includes(` - /${n}/index.html: ${m}`), `${n}: ${m}\n${r.erros}`);
  assert.ok(!r.erros.includes(' - /index.html'), 'as páginas corretas não são acusadas');
});

test('check: acusa cada problema de SEO, de link e de redirecionamento', () => {
  const casos = {
    lang: [{ lang: '' }, 'sem lang="pt-BR"'],
    titulo: [{ titulo: '' }, 'sem <title>'],
    'titulo-vazio': [{ titulo: '<title> </title>' }, 'sem <title>'],
    descricao: [{ descricao: '' }, 'sem description'],
    canonical: [{ canonical: '' }, 'sem canonical'],
    'canonical-fora': [{ canonical: '<link rel="canonical" href="https://outro.com/">' }, 'canonical fora do baseUrl'],
    og: [{ og: '' }, 'sem Open Graph/Twitter Card'],
    h1: [{ h1: '' }, 'precisa ter exatamente um <h1>'],
    'repetida-a': [{ titulo: '<title>Igual</title>', descricao: '<meta name="description" content="Igual">' }],
    'repetida-b': [
      { titulo: '<title>Igual</title>', descricao: '<meta name="description" content="Igual">' },
      'título repetido (também em /repetida-a/index.html)',
      'description repetida (também em /repetida-a/index.html)',
    ],
    longa: [{ descricao: `<meta name="description" content="${'a'.repeat(321)}">` }, 'description longa demais (321)'],
    http: [{ corpo: '<a href="http://x.com" rel="noopener noreferrer">a</a>' }, 'link externo sem https: http://x.com'],
    rel: [{ corpo: '<a href="https://x.com">a</a>' }, 'link externo sem rel="noopener noreferrer"'],
    base: [
      { corpo: '<a href="/outro/">a</a><img src="/a.png">' },
      'link interno que não respeita o basePath: /outro/',
      'recurso que não respeita o basePath: /a.png',
    ],
    quebrado: [
      { corpo: `<a href="${BASE}/nada/">a</a><img src="${BASE}/nada.png">` },
      `link quebrado: ${BASE}/nada/`,
      `recurso inexistente: ${BASE}/nada.png`,
    ],
    ancora: [{ corpo: `<a href="${BASE}/#nada">a</a>` }, `âncora inexistente: ${BASE}/#nada`],
    redireciona: [
      { cabeca: '<meta http-equiv="refresh" content="0; url=https://x.com/">' },
      'redirecionamento para página inexistente ou externa',
    ],
  };
  const arquivos = arquivosBons();
  for (const [n, [o]] of Object.entries(casos)) arquivos[`${n}/index.html`] = pagina(n, o);
  arquivos['vai/index.html'] = pagina('vai', {
    cabeca: `<meta http-equiv="refresh" content="0; url=${BASE}/">`,
    lang: '',
  });
  const r = confere(arquivos);
  assert.equal(r.codigo, 1);
  for (const [n, [, ...mensagens]] of Object.entries(casos))
    for (const m of mensagens) assert.ok(r.erros.includes(` - /${n}/index.html: ${m}`), `${n}: ${m}\n${r.erros}`);
  assert.ok(!r.erros.includes('/vai/'), 'redirecionamento interno é aceito e não precisa de SEO');
});

test('check: acusa arquivos que faltam e endereços errados no mapa, no manifesto, no CSS e no JavaScript', () => {
  const ruins = {
    ...arquivosBons(),
    'sitemap.xml': '<loc>https://outro.com/</loc><loc>https://rcjrpaulo.github.io/quanto-fica/nada/</loc>',
    'manifest.webmanifest': JSON.stringify({ start_url: '/', icons: [{ src: `${BASE}/nada.png` }] }),
    'assets/app.js': "fetch('https://espiao.com/x'); a('https://www.gov.br/x')",
    'assets/site.css': "@font-face{src:url('https://x.com/f.woff')}",
  };
  delete ruins['og.png'];
  let r = confere(ruins, { QF_CONFIG: 'test/fixtures/config-consentimento.json' });
  for (const m of [
    'falta o arquivo og.png',
    'falta .well-known/security.txt',
    'inexistente: https://outro.com/',
    'inexistente: https://rcjrpaulo.github.io/quanto-fica/nada/',
    'start_url não respeita',
    `ícone inexistente ${BASE}/nada.png`,
    'site.css carrega recurso externo',
    'endereço externo não previsto: https://espiao.com',
  ])
    assert.ok(r.erros.includes(m), m + '\n' + r.erros);
  assert.match(r.erros, /\n8 problema\(s\)/);

  r = confere({ 'a.html': '<p>' + '<a href="http://x.com">x</a>'.repeat(60) });
  assert.match(r.erros, /\.\.\. e mais \d+/, 'a lista longa é cortada em 60');
  assert.ok(!r.erros.includes('Error: '), 'arquivo que falta é relatado, não derruba o check');
});

test('check: gmail só passa se for o e-mail de contato configurado', () => {
  const contato = 'site.exemplo@' + 'gmail.com';
  const config = join(temporaria(), 'config.json');
  writeFileSync(config, JSON.stringify({ ...cfg, emailContato: contato }));
  const arquivos = { ...arquivosBons(), '.well-known/security.txt': `Contact: mailto:${contato}` };
  assert.equal(confere(arquivos, { QF_CONFIG: relative(raiz, config) }).codigo, 0);
  assert.equal(confere(arquivos).codigo, 1);
});

test('check: site sem basePath e com serviços ligados', () => {
  const pasta = temporaria();
  const config = join(pasta, 'config.json');
  writeFileSync(
    config,
    JSON.stringify({ baseUrl: 'https://exemplo.com.br/', adsenseClient: 'ca-pub-0000000000000000' })
  );
  const arquivos = Object.fromEntries(
    Object.entries(arquivosBons()).map(([k, v]) => [
      k,
      v
        .replaceAll('https://rcjrpaulo.github.io/quanto-fica', 'https://exemplo.com.br')
        .replaceAll(BASE + '/', '/')
        .replaceAll("script-src 'self'", "script-src 'self' https://pagead2.googlesyndication.com"),
    ])
  );
  const r = confere(arquivos, { QF_CONFIG: relative(raiz, config) });
  assert.equal(r.erros, '');
  assert.equal(r.codigo, 0);
});
