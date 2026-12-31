// O que as páginas por valor têm em comum: lista de valores, rótulos, moldura e tabela por salário.
import { brl, brlCurto } from '../../calc/util.js';
import { tabela } from '../../ui/render.js';
import { AVISO_ESTIMATIVA, cartoesCalculadoras, faqHtml, faqLd, fontesHtml } from '../layout.js';
import { contaPalavras } from '../conteudo.js';

const faixa = (de, ate, passo) => Array.from({ length: Math.floor((ate - de) / passo) + 1 }, (_, i) => de + i * passo);
export const VALORES_SALARIO = [...faixa(1800, 15000, 100), ...faixa(15500, 30000, 500)];
export const VALORES_500 = faixa(2000, 30000, 500);
export const GRADE_RESCISAO = {
  salarios: [2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000, 10000],
  anos: [1, 2, 3, 5, 10],
};

export const entradas = (valores, t) => [
  { slug: 'salario-minimo', valor: t.salarioMinimo.mensal, minimo: true },
  ...valores.map(v => ({ slug: String(v), valor: v, minimo: false })),
];
export const rot = e => (e.minimo ? 'um salário mínimo' : brlCurto(e.valor));
export const rotCurto = e => (e.minimo ? `salário mínimo (${brl(e.valor)})` : brlCurto(e.valor));
export const vizinhos = (lista, i, n = 2) => lista.slice(Math.max(0, i - n), i + n + 1);
export const maisProximo = (lista, valor) =>
  lista.reduce((a, b) => (Math.abs(b.valor - valor) < Math.abs(a.valor - valor) ? b : a));

export function redireciona(site, de, para) {
  return {
    caminho: de,
    redireciona: true,
    foraDoSitemap: true,
    html: `<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8">${site.metasSeguranca}<title>Redirecionando…</title><link rel="canonical" href="${site.abs(para)}"><meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0; url=${site.url(para)}"></head><body><p>Esta página mudou para <a href="${site.url(para)}">${site.abs(para)}</a>.</p></body></html>\n`,
  };
}

export function moldura(site, o) {
  const corpo = `<div class="abre"><span class="selo-ano">${o.selo}</span><h1>${o.h1}</h1><p class="lide">${o.lide}</p></div>
${o.corpo}
<p class="estimativa">${AVISO_ESTIMATIVA}</p>
${site.anuncio('programatica')}
${faqHtml(o.faq)}
<section class="secao"><h2>Faça a conta com os seus dados</h2>${cartoesCalculadoras(site, o.relacionadas)}</section>
${fontesHtml(o.t, o.fontes || ['salarioMinimo', 'inss', 'irrf'])}`;
  return {
    caminho: o.caminho,
    palavras: contaPalavras(corpo),
    html: site.pagina({
      caminho: o.caminho,
      titulo: o.titulo,
      descricao: o.descricao,
      migalhas: o.migalhas,
      corpo,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: o.titulo,
          url: site.abs(o.caminho),
          description: o.descricao,
          inLanguage: 'pt-BR',
          isPartOf: { '@type': 'WebSite', name: site.cfg.nome, url: site.abs('/') },
        },
        faqLd(o.faq),
      ].filter(Boolean),
    }),
  };
}

/** Selo do topo da página: o ano da tabela e, se for o caso, o aviso de INSS provisório. */
export const seloDaTabela = t => `Tabela de ${t.ano}${t.inss.provisorio ? ' · INSS provisório' : ''}`;

export function paginaTabelaSimples(site, lista, t, o) {
  const linhas = lista.map(e => [
    `<a href="${site.url(`/${o.slug}/${e.slug}/`)}">${e.minimo ? brl(e.valor) + ' (mínimo)' : brl(e.valor)}</a>`,
    ...o.colunas(e),
  ]);
  const caminho = `/${o.slug}/tabela/`;
  return moldura(site, {
    t,
    caminho,
    selo: seloDaTabela(t),
    h1: o.h1,
    lide: o.lide,
    titulo: o.titulo,
    descricao: o.descricao,
    migalhas: [
      [`/${o.slug}/`, o.nome],
      [caminho, 'Tabela por salário'],
    ],
    corpo: `<section class="prosa larga">${o.intro}${tabela(o.cabecalhos, linhas, { rotulo: o.titulo })}</section>`,
    relacionadas: o.relacionadas,
  });
}
