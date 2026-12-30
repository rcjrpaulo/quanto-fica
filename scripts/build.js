// Gera o site estático em dist/. Uso: npm run build
// Variáveis opcionais: QF_HOJE=AAAA-MM-DD (simula a data, útil para ver a virada do ano).
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import * as calc from '../src/calc/index.js';
import * as render from '../src/ui/render.js';
import { CALCULADORAS, resultadoHtml, valoresPadrao, lerValores } from '../src/ui/calculadoras.js';
import { criaSite, LOGO } from '../src/site/layout.js';
import { lerPasta } from '../src/site/conteudo.js';
import { paginaInicio, paginaIndiceCalculadoras, paginaCalculadora, paginasGuias, paginasInstitucionais, paginaTabelas } from '../src/site/paginas.js';
import { paginasProgramaticas, extrasCalculadora } from '../src/site/programaticas.js';
import { validaConfig, arquivoHeaders, securityTxt } from '../src/site/seguranca.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.QF_DIST ? join(raiz, process.env.QF_DIST) : join(raiz, 'dist');
if (!dist.startsWith(raiz + '/dist')) throw new Error('QF_DIST precisa ser uma pasta do projeto que comece com "dist"');
const ler = (p) => readFileSync(join(raiz, p), 'utf8');

// ----- configuração e tabelas -----
// QF_CONFIG troca o arquivo de configuração (usado pelo e2e para testar o aviso de privacidade com IDs fictícios)
const cfg = JSON.parse(ler(process.env.QF_CONFIG || 'site.config.json'));
const avisosConfig = validaConfig(cfg);
const tabelas = {};
for (const arq of readdirSync(join(raiz, 'data/tabelas'))) {
  if (arq.endsWith('.json')) tabelas[arq.replace('.json', '')] = JSON.parse(ler('data/tabelas/' + arq));
}
const hoje = calc.hojeBrasil(process.env.QF_HOJE);
const ano = calc.anoVigente(tabelas, hoje);
const t = tabelas[ano];
const ctx = { hoje, ano, t, tabelas, anos: calc.anosDisponiveis(tabelas), jornada: calc.jornadaVigente(t, hoje) };

// ----- JavaScript do navegador: junta os módulos num arquivo só -----
const MODULOS = [
  'calc/util.js', 'calc/datas.js', 'calc/tabelas.js', 'calc/inss.js', 'calc/irrf.js', 'calc/salario.js', 'calc/decimo.js', 'calc/ferias.js',
  'calc/rescisao.js', 'calc/jornada.js', 'calc/fgts.js', 'calc/seguro.js', 'calc/mei.js', 'calc/financas.js', 'calc/cltpj.js',
  'ui/render.js', 'ui/seguro.js', 'ui/calculadoras.js', 'ui/app.js',
];

export function empacota() {
  const nomes = new Map();
  let saida = `/* ${cfg.nome} — gerado por scripts/build.js; não edite. */\n(function(){"use strict";\nconst TABELAS=${JSON.stringify(tabelas)};\n`;
  for (const m of MODULOS) {
    let codigo = ler('src/' + m);
    codigo = codigo.replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '');
    codigo = codigo.replace(/^export\s+\{[^}]*\};?[ \t]*$/gm, '');
    codigo = codigo.replace(/^export\s+(?=(async\s+)?(function|const|let|class)\s)/gm, '');
    if (/^(import|export)\s/m.test(codigo)) throw new Error(`Sobrou import/export em ${m}`);
    for (const x of codigo.matchAll(/^(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      if (nomes.has(x[1])) throw new Error(`Nome repetido no pacote: "${x[1]}" em ${m} e ${nomes.get(x[1])}`);
      nomes.set(x[1], m);
    }
    codigo = codigo.replace(/\/\*\*[\s\S]*?\*\/\n?/g, '').replace(/^\s*\/\/.*\n/gm, '').replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n');
    saida += `// ${m}\n${codigo}\n`;
  }
  return saida + '})();\n';
}

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

function principal() {
  const inicio = Date.now();
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(join(dist, 'assets'), { recursive: true });

  const js = empacota();
  const css = ler('src/css/site.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n');
  writeFileSync(join(dist, 'assets/app.js'), js);
  writeFileSync(join(dist, 'assets/site.css'), css);

  const site = criaSite(cfg, ctx, { js: hash(js), css: hash(css) });
  const padrao = (slug, extra = {}, anoTabela = ano) => {
    const tb = tabelas[anoTabela];
    return { ...valoresPadrao(CALCULADORAS[slug], { t: tb, hoje, base: site.base, tabelas }), ...extra };
  };
  // contexto disponível nas expressões {{ }} dos arquivos de conteúdo
  site.contexto = () => ({
    ...calc,
    ...render,
    t,
    T: (a) => tabelas[a],
    ano,
    hoje,
    anos: ctx.anos,
    jornada: ctx.jornada,
    cfg,
    site,
    v: {},
    link: (p) => site.url(p),
    /** Resultado completo de uma calculadora, em HTML, com os valores informados (texto, como no formulário). */
    exemplo: (slug, cru = {}, anoTabela = ano) => `<div class="resultado">${resultadoHtml(slug, padrao(slug, cru, anoTabela), tabelas[anoTabela], { t: tabelas[anoTabela], hoje, base: site.base, tabelas })}</div>`,
    /** Resultado bruto (objeto) de uma calculadora, para citar números no texto. */
    conta: (slug, cru = {}, anoTabela = ano) => {
      const def = CALCULADORAS[slug];
      return def.calcular(lerValores(def, padrao(slug, cru, anoTabela)), tabelas[anoTabela], { t: tabelas[anoTabela], hoje });
    },
  });

  const guiasCrus = lerPasta(join(raiz, 'conteudo/guias'));
  const { paginas: pgGuias, prontos: guias } = paginasGuias(site, guiasCrus);
  const conteudos = Object.fromEntries(lerPasta(join(raiz, 'conteudo/calculadoras')).map((c) => [c.slug, c]));

  const paginas = [];
  paginas.push(paginaInicio(site, guias));
  paginas.push(paginaIndiceCalculadoras(site));
  for (const slug of Object.keys(CALCULADORAS)) {
    if (!conteudos[slug]) throw new Error(`Falta o arquivo conteudo/calculadoras/${slug}.html`);
    paginas.push(paginaCalculadora(site, slug, conteudos[slug], extrasCalculadora(site, slug), guias));
  }
  paginas.push(...pgGuias);
  paginas.push(...paginasInstitucionais(site, lerPasta(join(raiz, 'conteudo/paginas'))));
  paginas.push(paginaTabelas(site));
  paginas.push(...paginasProgramaticas(site));

  // grava as páginas
  const vistos = new Set();
  for (const p of paginas) {
    if (vistos.has(p.caminho)) throw new Error('Caminho repetido: ' + p.caminho);
    vistos.add(p.caminho);
    const pasta = join(dist, p.caminho);
    mkdirSync(pasta, { recursive: true });
    writeFileSync(join(pasta, 'index.html'), p.html);
  }

  // 404
  writeFileSync(
    join(dist, '404.html'),
    site.pagina({
      caminho: '/404.html',
      titulo: 'Página não encontrada',
      descricao: 'Esta página não existe ou mudou de endereço.',
      noindex: true,
      corpo: `<div class="abre"><h1>Essa conta não fechou</h1><p class="lide">A página que você procurou não existe ou mudou de endereço. Tente uma destas:</p></div><ul class="etiquetas"><li><a href="${site.url('/')}">Início</a></li><li><a href="${site.url('/salario-liquido/')}">Salário líquido</a></li><li><a href="${site.url('/rescisao/')}">Rescisão</a></li><li><a href="${site.url('/calculadoras/')}">Todas as calculadoras</a></li><li><a href="${site.url('/guias/')}">Guias</a></li></ul>`,
    }),
  );

  // sitemap, robots, manifesto, ícones
  const indexaveis = paginas.filter((p) => !p.foraDoSitemap);
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexaveis.map((p) => `<url><loc>${site.abs(p.caminho)}</loc><lastmod>${hoje}</lastmod></url>`).join('\n')}\n</urlset>\n`,
  );
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.abs('/sitemap.xml')}\n`);
  writeFileSync(
    join(dist, 'manifest.webmanifest'),
    JSON.stringify(
      {
        name: `${cfg.nome} — calculadoras trabalhistas`,
        short_name: cfg.nome,
        description: 'Calculadoras de salário líquido, rescisão, férias e 13º com a conta explicada.',
        lang: 'pt-BR',
        start_url: site.url('/'),
        scope: site.url('/'),
        display: 'standalone',
        background_color: '#f5f1e6',
        theme_color: '#0a6245',
        icons: [
          { src: site.url('/icon-192.png'), sizes: '192x192', type: 'image/png' },
          { src: site.url('/icon-512.png'), sizes: '512x512', type: 'image/png' },
          { src: site.url('/favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      null,
      2,
    ),
  );
  writeFileSync(join(dist, 'favicon.svg'), LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(' aria-hidden="true" focusable="false"', ''));
  const pastaImg = join(raiz, 'src/assets');
  if (existsSync(pastaImg)) for (const arq of readdirSync(pastaImg)) copyFileSync(join(pastaImg, arq), join(dist, arq));
  for (const obrigatorio of ['og.png', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
    if (!existsSync(join(dist, obrigatorio))) console.warn(`AVISO: falta src/assets/${obrigatorio} (rode "npm run og" para gerar).`);
  }
  writeFileSync(join(dist, '.nojekyll'), '');
  // segurança: cabeçalhos para hospedagens que aceitam _headers e canal para avisos de falha
  writeFileSync(join(dist, '_headers'), arquivoHeaders(cfg));
  const sec = securityTxt(cfg, hoje, site.abs);
  if (sec) {
    mkdirSync(join(dist, '.well-known'), { recursive: true });
    writeFileSync(join(dist, '.well-known/security.txt'), sec);
  }

  const stubs = paginas.filter((p) => p.redireciona).length;
  const magras = paginas.filter((p) => p.palavras !== undefined && p.palavras < 250);
  console.log(`Data usada: ${hoje} · tabela vigente: ${ano}${t.provisorio ? ' (parte provisória)' : ''}`);
  console.log(`${paginas.length - stubs} páginas de conteúdo + ${stubs} redirecionamentos + 404 em ${Date.now() - inicio} ms`);
  console.log(`No sitemap: ${indexaveis.length} · app.js ${(js.length / 1024).toFixed(1)} KB · site.css ${(css.length / 1024).toFixed(1)} KB`);
  if (avisosConfig.length) {
    const linha = '!'.repeat(78);
    console.warn(`\n${linha}\n${avisosConfig.map((a) => 'ATENÇÃO (LGPD): ' + a).join('\n')}\n${linha}\n`);
  }
  if (magras.length) console.warn(`AVISO: ${magras.length} página(s) com menos de 250 palavras de texto: ${magras.slice(0, 5).map((p) => p.caminho).join(', ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
