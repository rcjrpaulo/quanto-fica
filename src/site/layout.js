// Moldura comum de todas as páginas: <head> com SEO, topo, migalhas, rodapé e blocos opcionais
// (anúncio, apoio via Pix, afiliados, aviso de cookies), que só aparecem quando configurados.
import { esc } from '../ui/render.js';
import { CALCULADORAS, CATEGORIAS } from '../ui/calculadoras.js';
import { montaCsp, urlHttps } from './seguranca.js';

export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8" fill="#0a6245"/><rect x="7" y="9.5" width="18" height="4.2" rx="2.1" fill="#fffdf7"/><rect x="7" y="18.3" width="10.5" height="4.2" rx="2.1" fill="#fffdf7"/><circle cx="22.4" cy="20.4" r="2.7" fill="#f2b632"/></svg>`;

export const AVISO_ESTIMATIVA =
  'Este resultado é uma <strong>estimativa para conferência</strong>. Convenção coletiva, acordos, adicionais e situações específicas do seu contrato podem mudar os valores. O Quanto Fica não substitui contador, advogado, o RH da empresa nem o sindicato.';

export function criaSite(cfg, ctx, recursos) {
  const base = cfg.basePath || '';
  const url = p => base + p;
  const abs = p => cfg.baseUrl.replace(/\/$/, '') + p;
  const temAds = !!cfg.adsenseClient;
  const temGa = !!cfg.ga4Id;
  const csp = montaCsp(cfg);
  /** Metas de segurança, iguais em todas as páginas (inclusive nos redirecionamentos). */
  const metasSeguranca = `<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`;

  const menu = [
    ['/salario-liquido/', 'Salário líquido'],
    ['/rescisao/', 'Rescisão'],
    ['/ferias/', 'Férias'],
    ['/decimo-terceiro/', '13º'],
    ['/calculadoras/', 'Todas'],
    ['/guias/', 'Guias'],
    ['/tabelas/', 'Tabelas'],
  ];

  function anuncio(posicao) {
    if (!temAds) return '';
    const slot = (cfg.adsenseSlots || {})[posicao] || (cfg.adsenseSlots || {}).padrao || '';
    return `<div class="ad-slot" data-posicao="${esc(posicao)}"><ins class="adsbygoogle" data-ad-client="${esc(cfg.adsenseClient)}"${slot ? ` data-ad-slot="${esc(slot)}"` : ''} data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
  }

  function apoie() {
    if (!cfg.pixChave) return '';
    return `<aside class="apoie" aria-label="Apoie o projeto"><strong>Apoie o projeto.</strong> O ${esc(cfg.nome)} é gratuito e não pede cadastro. Se uma conta daqui te ajudou, você pode contribuir com qualquer valor pelo Pix: <span class="pix">${esc(cfg.pixChave)}</span></aside>`;
  }

  function afiliados(slugPagina) {
    const itens = Object.values(cfg.afiliados || {}).filter(
      a => a && urlHttps(a.url) && (!a.paginas || a.paginas.includes(slugPagina))
    );
    if (!itens.length) return '';
    return itens
      .map(
        a =>
          `<aside class="afiliado"><span class="rotulo-afiliado">link de afiliado</span><a href="${esc(a.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(a.rotulo || a.url)}</a>${a.descricao ? ` — ${esc(a.descricao)}` : ''} <small>Se você contratar por este link, o ${esc(cfg.nome)} pode receber uma comissão, sem custo extra para você.</small></aside>`
      )
      .join('');
  }

  function migalhasHtml(migalhas) {
    if (!migalhas || !migalhas.length) return '';
    const itens = [['/', 'Início'], ...migalhas];
    return `<nav class="migalhas miolo" aria-label="Você está em"><ol>${itens.map(([p, n], i) => (i === itens.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${url(p)}">${esc(n)}</a></li>`)).join('')}</ol></nav>`;
  }

  function migalhasLd(migalhas, caminho) {
    if (!migalhas || !migalhas.length) return null;
    const itens = [['/', 'Início'], ...migalhas];
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: itens.map(([p, n], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: n,
        item: abs(i === itens.length - 1 ? caminho : p),
      })),
    };
  }

  function rodape() {
    const porCat = Object.entries(CATEGORIAS).map(([cat, nome]) => {
      const links = Object.entries(CALCULADORAS)
        .filter(([, d]) => d.categoria === cat)
        .map(([slug, d]) => `<li><a href="${url('/' + slug + '/')}">${esc(d.nome)}</a></li>`)
        .join('');
      return `<div><h2>${esc(nome)}</h2><ul>${links}</ul></div>`;
    });
    return `<footer class="rodape"><div class="miolo"><div class="colunas">${porCat.join('')}
<div><h2>O site</h2><ul>
<li><a href="${url('/guias/')}">Guias</a></li>
<li><a href="${url('/tabelas/')}">Tabelas de ${ctx.ano}</a></li>
<li><a href="${url('/sobre/')}">Sobre</a></li>
<li><a href="${url('/contato/')}">Contato</a></li>
<li><a href="${url('/privacidade/')}">Política de privacidade</a></li>
<li><a href="${url('/privacidade/')}#preferencias">Preferências de privacidade</a></li>
<li><a href="${url('/termos/')}">Termos de uso</a></li>
</ul></div></div>
<p class="fim">${esc(cfg.nome)} — calculadoras trabalhistas e financeiras com a conta explicada. Os resultados são estimativas para conferência e não substituem contador, advogado ou o RH da sua empresa. Tabelas conferidas em fontes oficiais em ${ctx.hoje.split('-').reverse().join('/')}.</p>
</div></footer>`;
  }

  /** Opções de privacidade (uma caixa por serviço configurado, nenhuma pré-marcada) e os três botões. */
  function opcoesPrivacidade(id) {
    const caixas = [
      temAds
        ? `<label class="marcar"><input type="checkbox" name="anuncios"> <span><strong>Anúncios</strong> (Google AdSense): permite que o Google use cookies para exibir e medir anúncios, inclusive personalizados.</span></label>`
        : '',
      temGa
        ? `<label class="marcar"><input type="checkbox" name="estatisticas"> <span><strong>Estatísticas</strong> (Google Analytics): permite contar visitas e saber quais páginas são mais usadas.</span></label>`
        : '',
    ].join('');
    return `<form class="privacidade-form" data-privacidade aria-labelledby="${id}">${caixas}<div class="acoes"><button type="button" class="botao igual" data-acao="recusar">Recusar tudo</button><button type="button" class="botao igual" data-acao="salvar">Salvar minha escolha</button><button type="button" class="botao igual" data-acao="aceitar">Aceitar tudo</button></div><p class="nota" data-privacidade-status role="status"></p></form>`;
  }

  /** Aviso de privacidade: só existe quando há anúncios ou estatísticas configurados. Nada carrega antes da escolha. */
  function consentimento() {
    if (!temAds && !temGa) return '';
    const oQue = [temAds ? 'anúncios do Google AdSense' : '', temGa ? 'estatísticas de visita (Google Analytics)' : '']
      .filter(Boolean)
      .join(' e ');
    return `<section id="consentimento" role="region" aria-labelledby="consentimento-titulo" hidden><h2 id="consentimento-titulo">Sua privacidade</h2><p>Este site pode usar ${oQue}. Eles só são ligados se você aceitar, e você pode mudar de ideia quando quiser em "Preferências de privacidade", no rodapé. As contas que você faz não saem do seu aparelho em nenhum caso. <a href="${url('/privacidade/')}">Política de privacidade</a>.</p>${opcoesPrivacidade('consentimento-titulo')}</section>`;
  }

  /** Bloco "Preferências de privacidade" da página de privacidade: escolhas (se houver serviços) e apagar dados. */
  function preferencias() {
    const escolhas =
      temAds || temGa
        ? `<p>Marque o que você aceita. Nada vem marcado, e recusar tem o mesmo peso de aceitar. A escolha fica guardada só neste aparelho.</p>${opcoesPrivacidade('preferencias')}`
        : `<p>Com a configuração atual, o site não usa anúncios nem estatísticas, então não há o que aceitar ou recusar: nenhum cookie é gravado e nenhuma informação é enviada a terceiros.</p>`;
    return `${escolhas}<h3>Apagar meus dados deste aparelho</h3><p>O botão abaixo apaga tudo o que este site guardou no seu navegador: os valores das calculadoras${temAds || temGa ? ', a sua escolha de privacidade e os cookies de anúncios e estatísticas deste endereço' : ''}.</p><p><button type="button" class="botao" data-apagar-dados>Apagar meus dados deste aparelho</button></p><p class="nota" data-apagar-status role="status"></p>`;
  }

  /**
   * Monta a página completa.
   * o: { caminho, titulo, descricao, corpo, migalhas, jsonld, tipoOg, noindex, semMarca }
   */
  function pagina(o) {
    const titulo = o.semMarca ? o.titulo : `${o.titulo} | ${cfg.nome}`;
    const canonica = abs(o.caminho);
    const og = abs('/og.png');
    const lds = [...(o.jsonld || [])];
    const ml = migalhasLd(o.migalhas, o.caminho);
    if (ml) lds.push(ml);
    const ativo = menu.find(([p]) => o.caminho === p || (p !== '/' && o.caminho.startsWith(p)));
    return `<!DOCTYPE html>
<html lang="pt-BR" data-base="${esc(base)}"${temAds ? ` data-ads="${esc(cfg.adsenseClient)}"` : ''}${temGa ? ` data-ga="${esc(cfg.ga4Id)}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${metasSeguranca}
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(o.descricao)}">
<link rel="canonical" href="${esc(canonica)}">
${o.noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}<meta property="og:type" content="${o.tipoOg || 'website'}">
<meta property="og:site_name" content="${esc(cfg.nome)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(o.titulo)}">
<meta property="og:description" content="${esc(o.descricao)}">
<meta property="og:url" content="${esc(canonica)}">
<meta property="og:image" content="${esc(og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.titulo)}">
<meta name="twitter:description" content="${esc(o.descricao)}">
<meta name="twitter:image" content="${esc(og)}">
<link rel="icon" href="${url('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${url('/favicon.png')}" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${url('/apple-touch-icon.png')}">
<link rel="manifest" href="${url('/manifest.webmanifest')}">
<meta name="theme-color" content="#f5f1e6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0f1512" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="${url('/assets/site.css')}?v=${recursos.css}">
<script defer src="${url('/assets/app.js')}?v=${recursos.js}"></script>
${lds.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo"><div class="miolo">
<a class="marca" href="${url('/')}" aria-label="${esc(cfg.nome)} — página inicial">${LOGO}<span>Quanto <b>Fica</b></span></a>
<nav class="menu" aria-label="Principal">${menu.map(([p, n]) => `<a href="${url(p)}"${ativo && ativo[0] === p ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</nav>
</div></header>
${migalhasHtml(o.migalhas)}
<main id="conteudo" class="miolo">
${o.corpo}
</main>
${rodape()}
${consentimento()}
</body>
</html>
`;
  }

  return {
    cfg,
    ctx,
    base,
    url,
    abs,
    pagina,
    anuncio,
    apoie,
    afiliados,
    preferencias,
    metasSeguranca,
    csp,
    temAds,
    temGa,
  };
}

/** Cartões de links para calculadoras. */
export function cartoesCalculadoras(site, slugs, classe = '') {
  return `<ul class="grade">${slugs
    .filter(s => CALCULADORAS[s])
    .map(
      s =>
        `<li><a class="cartao ${classe}" href="${site.url('/' + s + '/')}"><strong>${esc(CALCULADORAS[s].nome)}</strong><span>${esc(CALCULADORAS[s].curto)}</span></a></li>`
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
      name: f.pergunta,
      acceptedAnswer: { '@type': 'Answer', text: f.resposta },
    })),
  };
}

export function faqHtml(faq, titulo = 'Perguntas frequentes') {
  if (!faq || !faq.length) return '';
  return `<section class="faq"><h2>${titulo}</h2>${faq.map(f => `<h3>${f.pergunta}</h3><p>${f.resposta}</p>`).join('')}</section>`;
}

/** Linha de fontes oficiais usadas por uma página. */
export function fontesHtml(t, secoes) {
  const vistos = new Set();
  const itens = [];
  for (const s of secoes) {
    const sec = t[s];
    if (!sec) continue;
    for (const f of [sec.fonte, sec.fonteReducao].filter(Boolean)) {
      if (vistos.has(f.url + f.nome)) continue;
      vistos.add(f.url + f.nome);
      if (!urlHttps(f.url))
        throw new Error(`Fonte com endereço que não é https em data/tabelas/${t.ano}.json: ${f.url}`);
      itens.push(`<a href="${esc(f.url)}" rel="noopener noreferrer">${esc(f.nome)}</a>`);
    }
  }
  if (!itens.length) return '';
  return `<p class="fonte"><strong>Fontes das tabelas de ${t.ano}:</strong> ${itens.join('; ')}. Conferido em ${t.conferidoEm.split('-').reverse().join('/')}.</p>`;
}
