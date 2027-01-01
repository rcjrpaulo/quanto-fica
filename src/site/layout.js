// Frame shared by all pages: <head> with SEO, header, breadcrumbs and footer. The optional blocks (ad,
// Pix, affiliates, privacy) live in blocks.js.
import { esc } from '../ui/render.js';
import { CALCULATORS, CATEGORIES } from '../ui/calculators.js';
import { adSlot, affiliates, supportBlock, consentBanner, preferences } from './blocks.js';
import { buildCsp, isHttpsUrl } from './security.js';

export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8" fill="#0a6245"/><rect x="7" y="9.5" width="18" height="4.2" rx="2.1" fill="#fffdf7"/><rect x="7" y="18.3" width="10.5" height="4.2" rx="2.1" fill="#fffdf7"/><circle cx="22.4" cy="20.4" r="2.7" fill="#f2b632"/></svg>`;

export const ESTIMATE_NOTICE =
  'Este resultado é uma <strong>estimativa para conferência</strong>. Convenção coletiva, acordos, adicionais e situações específicas do seu contrato podem mudar os valores. O Quanto Fica não substitui contador, advogado, o RH da empresa nem o sindicato.';

const MENU = [
  ['/salario-liquido/', 'Salário líquido'],
  ['/rescisao/', 'Rescisão'],
  ['/ferias/', 'Férias'],
  ['/decimo-terceiro/', '13º'],
  ['/calculadoras/', 'Todas'],
  ['/guias/', 'Guias'],
  ['/tabelas/', 'Tabelas'],
];

/** Home followed by the page's breadcrumbs; without breadcrumbs, nothing. */
const trail = breadcrumbs => (breadcrumbs && breadcrumbs.length ? [['/', 'Início'], ...breadcrumbs] : []);

function breadcrumbsHtml({ url }, breadcrumbs) {
  const items = trail(breadcrumbs);
  if (!items.length) return '';
  return `<nav class="breadcrumbs container" aria-label="Você está em"><ol>${items.map(([p, n], i) => (i === items.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${url(p)}">${esc(n)}</a></li>`)).join('')}</ol></nav>`;
}

function breadcrumbsLd({ abs }, breadcrumbs, path) {
  const items = trail(breadcrumbs);
  if (!items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([p, n], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: n,
      item: abs(i === items.length - 1 ? path : p),
    })),
  };
}

function footer({ cfg, ctx, url }) {
  const byCategory = Object.entries(CATEGORIES).map(([cat, name]) => {
    const links = Object.entries(CALCULATORS)
      .filter(([, d]) => d.category === cat)
      .map(([slug, d]) => `<li><a href="${url('/' + slug + '/')}">${esc(d.name)}</a></li>`)
      .join('');
    return `<div><h2>${esc(name)}</h2><ul>${links}</ul></div>`;
  });
  return `<footer class="footer"><div class="container"><div class="columns">${byCategory.join('')}
<div><h2>O site</h2><ul>
<li><a href="${url('/guias/')}">Guias</a></li>
<li><a href="${url('/tabelas/')}">Tabelas de ${ctx.year}</a></li>
<li><a href="${url('/sobre/')}">Sobre</a></li>
<li><a href="${url('/contato/')}">Contato</a></li>
<li><a href="${url('/privacidade/')}">Política de privacidade</a></li>
<li><a href="${url('/privacidade/')}#preferencias">Preferências de privacidade</a></li>
<li><a href="${url('/termos/')}">Termos de uso</a></li>
</ul></div></div>
<p class="closing">${esc(cfg.name)} — calculadoras trabalhistas e financeiras com a conta explicada. Os resultados são estimativas para conferência e não substituem contador, advogado ou o RH da sua empresa. Tabelas conferidas em fontes oficiais em ${ctx.today.split('-').reverse().join('/')}.</p>
</div></footer>`;
}

/**
 * Builds the complete page.
 * o: { path, title, description, body, breadcrumbs, jsonld, ogType, noindex, withoutBrand }
 */
function page(site, o) {
  const { cfg, abs, url, base, hasAds, hasGa } = site;
  const title = o.withoutBrand ? o.title : `${o.title} | ${cfg.name}`;
  const canonicalUrl = abs(o.path);
  const og = abs('/og.png');
  const lds = [...(o.jsonld || [])];
  const ml = breadcrumbsLd(site, o.breadcrumbs, o.path);
  if (ml) lds.push(ml);
  const active = MENU.find(([p]) => o.path === p || (p !== '/' && o.path.startsWith(p)));
  return `<!DOCTYPE html>
<html lang="pt-BR" data-base="${esc(base)}"${hasAds ? ` data-ads="${esc(cfg.adsenseClient)}"` : ''}${hasGa ? ` data-ga="${esc(cfg.ga4Id)}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${site.securityMetas}
<title>${esc(title)}</title>
<meta name="description" content="${esc(o.description)}">
<link rel="canonical" href="${esc(canonicalUrl)}">
${o.noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:site_name" content="${esc(cfg.name)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta property="og:image" content="${esc(og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.description)}">
<meta name="twitter:image" content="${esc(og)}">
<link rel="icon" href="${url('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${url('/favicon.png')}" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${url('/apple-touch-icon.png')}">
<link rel="manifest" href="${url('/manifest.webmanifest')}">
<meta name="theme-color" content="#f5f1e6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0f1512" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="${url('/assets/site.css')}?v=${site.assets.css}">
<script defer src="${url('/assets/app.js')}?v=${site.assets.js}"></script>
${lds.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
<header class="header"><div class="container">
<a class="brand" href="${url('/')}" aria-label="${esc(cfg.name)} — página inicial">${LOGO}<span>Quanto <b>Fica</b></span></a>
<nav class="menu" aria-label="Principal">${MENU.map(([p, n]) => `<a href="${url(p)}"${active && active[0] === p ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</nav>
</div></header>
${breadcrumbsHtml(site, o.breadcrumbs)}
<main id="conteudo" class="container">
${o.body}
</main>
${footer(site)}
${consentBanner(site)}
</body>
</html>
`;
}

/** The `site` object, which every page receives: configuration, year context, addresses and the frame. */
export function createSite(cfg, ctx, assets) {
  const base = cfg.basePath || '';
  const csp = buildCsp(cfg);
  const site = {
    cfg,
    ctx,
    assets,
    base,
    csp,
    hasAds: !!cfg.adsenseClient,
    hasGa: !!cfg.ga4Id,
    url: p => base + p,
    abs: p => cfg.baseUrl.replace(/\/$/, '') + p,
    /** Security metas, the same on every page (redirects included). */
    securityMetas: `<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`,
    page: o => page(site, o),
    adSlot: position => adSlot(site, position),
    supportBlock: () => supportBlock(site),
    affiliates: pageSlug => affiliates(site, pageSlug),
    preferences: () => preferences(site),
  };
  return site;
}

/** Link cards to calculators. */
export function calculatorCards(site, slugs, className = '') {
  return `<ul class="grid">${slugs
    .filter(s => CALCULATORS[s])
    .map(
      s =>
        `<li><a class="card ${className}" href="${site.url('/' + s + '/')}"><strong>${esc(CALCULATORS[s].name)}</strong><span>${esc(CALCULATORS[s].short)}</span></a></li>`
    )
    .join('')}</ul>`;
}

export function faqLd(faq) {
  if (!faq || !faq.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

export function faqHtml(faq, title = 'Perguntas frequentes') {
  if (!faq || !faq.length) return '';
  return `<section class="faq"><h2>${title}</h2>${faq.map(f => `<h3>${f.question}</h3><p>${f.answer}</p>`).join('')}</section>`;
}

/** Line with the official sources used by a page. */
export function sourcesHtml(t, sections) {
  const seen = new Set();
  const items = [];
  for (const s of sections) {
    const sec = t[s];
    if (!sec) continue;
    for (const f of [sec.source, sec.reductionSource].filter(Boolean)) {
      if (seen.has(f.url + f.name)) continue;
      seen.add(f.url + f.name);
      if (!isHttpsUrl(f.url))
        throw new Error(`Source with an address that is not https in data/tables/${t.year}.json: ${f.url}`);
      items.push(`<a href="${esc(f.url)}" rel="noopener noreferrer">${esc(f.name)}</a>`);
    }
  }
  if (!items.length) return '';
  return `<p class="source"><strong>Fontes das tabelas de ${t.year}:</strong> ${items.join('; ')}. Conferido em ${t.checkedOn.split('-').reverse().join('/')}.</p>`;
}
