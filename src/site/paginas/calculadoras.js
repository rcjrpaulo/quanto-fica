// Índice das calculadoras e a página de cada uma.
import { esc } from '../../ui/render.js';
import { CALCULADORAS, CATEGORIAS, resultadoHtml } from '../../ui/calculadoras.js';
import { formulario } from '../form.js';
import { contaPalavras, extraiFaq } from '../conteudo.js';
import { AVISO_ESTIMATIVA, cartoesCalculadoras, faqLd, fontesHtml } from '../layout.js';
import { avaliaConteudo, lista, organizacao } from './comum.js';

export function paginaIndiceCalculadoras(site) {
  const grupos = Object.entries(CATEGORIAS)
    .map(
      ([cat, nome]) =>
        `<h2>${esc(nome)}</h2>${cartoesCalculadoras(
          site,
          Object.keys(CALCULADORAS).filter(s => CALCULADORAS[s].categoria === cat)
        )}`
    )
    .join('');
  const total = Object.keys(CALCULADORAS).length;
  return {
    caminho: '/calculadoras/',
    html: site.pagina({
      caminho: '/calculadoras/',
      titulo: `Todas as calculadoras trabalhistas e financeiras de ${site.ctx.ano}`,
      descricao: `Lista das ${total} calculadoras do ${site.cfg.nome}: salário líquido, rescisão, férias, 13º, hora extra, FGTS, seguro-desemprego, INSS, IRRF, CLT x PJ, MEI e finanças.`,
      migalhas: [['/calculadoras/', 'Calculadoras']],
      corpo: `<div class="abre"><h1>Todas as calculadoras</h1><p class="lide">${total} calculadoras com a conta explicada e a tabela de ${site.ctx.ano}. Escolha a sua:</p></div>${grupos}`,
    }),
  };
}

export function paginaCalculadora(site, slug, conteudo, extras, guias) {
  const { ctx } = site;
  const def = CALCULADORAS[slug];
  const t = ctx.t;
  const ctxPadrao = { t, hoje: ctx.hoje, base: site.base, tabelas: ctx.tabelas };
  const form = formulario(slug, def, { ...ctxPadrao, ano: ctx.ano }, ctx.tabelas);
  const resultado = resultadoHtml(slug, form.cru, t, ctxPadrao);
  const { meta, corpo: corpoTexto } = avaliaConteudo(site, conteudo, `conteudo/calculadoras/${slug}.html`);
  const faq = extraiFaq(corpoTexto);
  const relacionadas = lista(meta.relacionadas);
  const guiasRel = lista(meta.guias)
    .map(g => guias.find(x => x.slug === g))
    .filter(Boolean);
  const provisoria = (def.secoes || []).some(s => t[s] && t[s].provisorio);
  const selo = def.secoes
    ? `<span class="selo-ano">Tabela de ${ctx.ano}${provisoria ? ' · parte provisória' : ''}</span>`
    : '';
  const corpo = `<div class="abre">${selo}<h1>${meta.h1}</h1><p class="lide">${meta.resumo}</p></div>
<div class="calc">
${form.html}
<section id="resultado" class="resultado" aria-label="Resultado do cálculo">${resultado}</section>
</div>
<p id="status" class="so-leitor" aria-live="polite"></p>
<p class="estimativa">${AVISO_ESTIMATIVA}</p>
${site.anuncio('resultado')}
<article class="prosa secao">${corpoTexto}</article>
${extras || ''}
${site.afiliados(slug)}
${relacionadas.length ? `<section class="secao"><h2>Calculadoras relacionadas</h2>${cartoesCalculadoras(site, relacionadas)}</section>` : ''}
${guiasRel.length ? `<section class="secao"><h2>Para entender melhor</h2><ul class="grade">${guiasRel.map(g => `<li><a class="cartao" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.titulo)}</strong><span>${esc(g.meta.resumo || '')}</span></a></li>`).join('')}</ul></section>` : ''}
${def.secoes ? fontesHtml(t, [...new Set(['salarioMinimo', ...def.secoes, ...(meta.fontes ? lista(meta.fontes) : [])])]) : ''}
${site.apoie()}`;
  const caminho = `/${slug}/`;
  return {
    caminho,
    palavras: contaPalavras(corpoTexto),
    html: site.pagina({
      caminho,
      titulo: meta.titulo,
      descricao: meta.descricao,
      migalhas: [
        ['/calculadoras/', 'Calculadoras'],
        [caminho, def.nome],
      ],
      corpo,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: meta.h1,
          url: site.abs(caminho),
          description: meta.descricao,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Qualquer (navegador)',
          inLanguage: 'pt-BR',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
          publisher: organizacao(site),
        },
        faqLd(faq),
      ].filter(Boolean),
    }),
  };
}
