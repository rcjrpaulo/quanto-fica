// Confere o site gerado em dist/: links internos, SEO básico e regras de segurança de cada página.
// Uso: npm run check (depois de npm run build). Sai com erro se achar qualquer problema.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, process.env.QF_DIST || 'dist');
const cfg = JSON.parse(readFileSync(join(raiz, process.env.QF_CONFIG || 'site.config.json'), 'utf8'));
const base = cfg.basePath || '';
const origem = new URL(cfg.baseUrl).origin;
const temTerceiros = !!(cfg.adsenseClient || cfg.ga4Id);

if (!existsSync(dist)) {
  console.error('Não achei a pasta do site gerado. Rode "npm run build" antes.');
  process.exit(1);
}

function lista(pasta) {
  const saida = [];
  for (const nome of readdirSync(pasta)) {
    const p = join(pasta, nome);
    if (statSync(p).isDirectory()) saida.push(...lista(p));
    else saida.push(p);
  }
  return saida;
}

const arquivos = lista(dist);
const htmls = arquivos.filter(a => a.endsWith('.html'));
const erros = [];
const erro = (arq, msg) => erros.push(`${arq.replace(dist, '')}: ${msg}`);
const ids = new Map(); // arquivo -> Set de ids (para conferir âncoras)
const idsDe = arq => {
  if (!ids.has(arq)) ids.set(arq, new Set([...readFileSync(arq, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  return ids.get(arq);
};
const desescapa = s =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

/** Resolve um caminho interno (já sem o basePath) para um arquivo de dist. */
function alvoInterno(caminho) {
  let p = join(dist, decodeURIComponent(caminho));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  return existsSync(p) && statSync(p).isFile() ? p : null;
}

let links = 0;
let externos = 0;
const titulos = new Map();
const descricoes = new Map();
let indexaveis = 0;

for (const arq of htmls) {
  const html = readFileSync(arq, 'utf8');
  const rel = arq.replace(dist, '');
  const redireciona = /http-equiv="refresh"/.test(html);
  const noindex = /<meta name="robots" content="noindex/.test(html);

  // ----- segurança -----
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  if (!csp) erro(arq, 'sem Content-Security-Policy');
  else {
    const c = desescapa(csp[1]);
    for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"])
      if (!c.includes(d)) erro(arq, `CSP sem ${d}`);
    const script = /script-src ([^;]+)/.exec(c);
    if (!script || /unsafe-inline|unsafe-eval/.test(script[1]))
      erro(arq, 'script-src ausente ou com unsafe-inline/unsafe-eval');
    if (!temTerceiros && /https?:/.test(c)) erro(arq, 'CSP cita domínio externo sem AdSense/GA4 configurados');
  }
  if (!/<meta name="referrer" content="strict-origin-when-cross-origin">/.test(html)) erro(arq, 'sem meta referrer');
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    const a = m[1];
    if (/type="application\/ld\+json"/.test(a)) continue;
    const src = /\ssrc="([^"]+)"/.exec(a);
    if (!src) erro(arq, 'script inline (só JSON-LD pode ficar dentro da página)');
    else if (!src[1].startsWith(base + '/')) erro(arq, `script de fora do site: ${src[1]}`);
  }
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch (e) {
      erro(arq, 'JSON-LD inválido');
    }
  }
  const semLd = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  if (/<[^>]+\son[a-z]+\s*=/i.test(semLd)) erro(arq, 'atributo de evento inline (onclick, onerror...)');
  if (/<[^>]+\sstyle\s*=/i.test(semLd)) erro(arq, 'atributo style inline (a CSP bloqueia)');
  if (/<style\b/i.test(semLd)) erro(arq, 'bloco <style> inline');
  if (/(href|src|action)\s*=\s*"\s*(javascript|data|vbscript):/i.test(semLd))
    erro(arq, 'endereço javascript:/data: em link ou recurso');
  for (const m of semLd.matchAll(
    /<(?:img|iframe|link|source|video|audio|embed|object)\b[^>]*?\s(?:src|href)="([^"]+)"[^>]*>/g
  )) {
    const tag = m[0];
    const u = desescapa(m[1]);
    if (/^<link\b/.test(tag) && /rel="canonical"/.test(tag)) continue;
    if (/^https?:|^\/\//.test(u)) erro(arq, `recurso carregado de fora do site: ${u}`);
  }
  if (/<iframe|<object|<embed/i.test(semLd)) erro(arq, 'iframe/object/embed na página');

  // ----- SEO -----
  if (!redireciona) {
    if (!/<html lang="pt-BR"/.test(html)) erro(arq, 'sem lang="pt-BR"');
    const t = /<title>([^<]*)<\/title>/.exec(html);
    const d = /<meta name="description" content="([^"]*)">/.exec(html);
    const can = /<link rel="canonical" href="([^"]+)">/.exec(html);
    if (!t || !t[1].trim()) erro(arq, 'sem <title>');
    if (!d || !d[1].trim()) erro(arq, 'sem description');
    if (!can) erro(arq, 'sem canonical');
    else if (!can[1].startsWith(cfg.baseUrl.replace(/\/$/, ''))) erro(arq, `canonical fora do baseUrl: ${can[1]}`);
    if (!/<meta property="og:image"/.test(html) || !/<meta name="twitter:card"/.test(html))
      erro(arq, 'sem Open Graph/Twitter Card');
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) erro(arq, 'precisa ter exatamente um <h1>');
    if (!noindex && t && d) {
      indexaveis++;
      if (titulos.has(t[1])) erro(arq, `título repetido (também em ${titulos.get(t[1])})`);
      else titulos.set(t[1], rel);
      if (descricoes.has(d[1])) erro(arq, `description repetida (também em ${descricoes.get(d[1])})`);
      else descricoes.set(d[1], rel);
      if (d[1].length > 320) erro(arq, `description longa demais (${d[1].length})`);
    }
  }

  // ----- links -----
  for (const m of semLd.matchAll(/<a\b([^>]*?)\shref="([^"]*)"([^>]*)>/g)) {
    const attrs = m[1] + ' ' + m[3];
    const href = desescapa(m[2]);
    if (href.startsWith('mailto:')) continue;
    if (/^https?:\/\//.test(href) && !href.startsWith(origem + base + '/')) {
      externos++;
      if (!href.startsWith('https://')) erro(arq, `link externo sem https: ${href}`);
      const r = /rel="([^"]*)"/.exec(attrs);
      if (!r || !/noopener/.test(r[1]) || !/noreferrer/.test(r[1]))
        erro(arq, `link externo sem rel="noopener noreferrer": ${href}`);
      continue;
    }
    links++;
    let caminho = href.startsWith(origem) ? href.slice(origem.length) : href;
    let ancora = '';
    const ih = caminho.indexOf('#');
    if (ih >= 0) {
      ancora = caminho.slice(ih + 1);
      caminho = caminho.slice(0, ih);
    }
    caminho = caminho.split('?')[0];
    let alvo = arq;
    if (caminho) {
      if (!caminho.startsWith(base + '/')) {
        erro(arq, `link interno que não respeita o basePath: ${href}`);
        continue;
      }
      alvo = alvoInterno(caminho.slice(base.length));
      if (!alvo) {
        erro(arq, `link quebrado: ${href}`);
        continue;
      }
    }
    if (ancora && !idsDe(alvo).has(ancora)) erro(arq, `âncora inexistente: ${href}`);
  }
  for (const m of html.matchAll(/<(?:link|script|img)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    const u = desescapa(m[1]).split('?')[0];
    if (/^https?:/.test(u)) continue; // canonical e afins já conferidos
    if (!u.startsWith(base + '/')) erro(arq, `recurso que não respeita o basePath: ${u}`);
    else if (!alvoInterno(u.slice(base.length))) erro(arq, `recurso inexistente: ${u}`);
  }
  if (redireciona) {
    const r = /http-equiv="refresh" content="0; url=([^"]+)"/.exec(html);
    if (!r || !r[1].startsWith(base + '/') || !alvoInterno(r[1].slice(base.length)))
      erro(arq, 'redirecionamento para página inexistente ou externa');
  }
}

// ----- arquivos do site -----
for (const obrigatorio of [
  'index.html',
  '404.html',
  'sitemap.xml',
  'robots.txt',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.png',
  'og.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  '_headers',
  '.nojekyll',
  'assets/app.js',
  'assets/site.css',
]) {
  if (!existsSync(join(dist, obrigatorio))) erros.push(`falta o arquivo ${obrigatorio}`);
}
if (cfg.emailContato && !existsSync(join(dist, '.well-known/security.txt')))
  erros.push('falta .well-known/security.txt');
const sitemap = existsSync(join(dist, 'sitemap.xml')) ? readFileSync(join(dist, 'sitemap.xml'), 'utf8') : '';
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
for (const loc of locs) {
  const semBase = loc.replace(cfg.baseUrl.replace(/\/$/, ''), '');
  if (semBase === loc || !alvoInterno(semBase)) erros.push(`sitemap aponta para página inexistente: ${loc}`);
}
if (existsSync(join(dist, 'manifest.webmanifest'))) {
  const man = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
  if (man.start_url !== base + '/') erros.push('manifest: start_url não respeita o basePath');
  for (const i of man.icons)
    if (!alvoInterno(i.src.slice(base.length))) erros.push(`manifest: ícone inexistente ${i.src}`);
}
// o JavaScript e o CSS do site não podem buscar nada fora dele (os endereços do Google só são usados depois do aceite)
const css = existsSync(join(dist, 'assets/site.css')) ? readFileSync(join(dist, 'assets/site.css'), 'utf8') : '';
if (/@import|url\(\s*['"]?(https?:)?\/\//.test(css)) erros.push('site.css carrega recurso externo');
const js = existsSync(join(dist, 'assets/app.js')) ? readFileSync(join(dist, 'assets/app.js'), 'utf8') : '';
const hostsNoJs = new Set([...js.matchAll(/['"`](https?:\/\/[^/'"`\s]+)/g)].map(m => m[1]));
for (const h of hostsNoJs) {
  const permitido =
    [
      'https://www.googletagmanager.com',
      'https://pagead2.googlesyndication.com',
      'https://schema.org',
      'http://localhost',
    ].includes(h) ||
    h.startsWith('https://www.planalto.gov.br') ||
    /\.gov\.br$/.test(h) ||
    /^https:\/\/(www\.)?(in\.gov\.br|lex\.com\.br)/.test(h);
  if (!permitido) erros.push(`app.js cita um endereço externo não previsto: ${h}`);
}
// nenhum caminho da máquina, e-mail pessoal ou segredo dentro do site publicado
for (const arq of arquivos.filter(a => /\.(html|js|css|json|txt|xml|webmanifest)$/.test(a) || a.endsWith('_headers'))) {
  const txt = readFileSync(arq, 'utf8');
  if (
    /\/Users\/|\/home\/[a-z]|C:\\\\Users|BEGIN (RSA |OPENSSH )?PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}/.test(
      txt
    )
  )
    erro(arq, 'caminho de máquina ou segredo no arquivo publicado');
  if (/@gmail\.com|@hotmail\.com|@outlook\.com/.test(txt) && !(cfg.emailContato && txt.includes(cfg.emailContato)))
    erro(arq, 'e-mail pessoal no arquivo publicado');
}

console.log(
  `${htmls.length} arquivos HTML · ${indexaveis} páginas indexáveis com título e descrição únicos · ${locs.length} URLs no sitemap`
);
console.log(`${links} links internos e ${externos} links externos conferidos`);
if (erros.length) {
  console.error(`\n${erros.length} problema(s):`);
  for (const e of erros.slice(0, 60)) console.error(' - ' + e);
  if (erros.length > 60) console.error(` ... e mais ${erros.length - 60}`);
  process.exit(1);
}
console.log(
  'Tudo certo: nenhum link quebrado, CSP em todas as páginas, nenhum script inline, nenhum recurso de terceiros.'
);
