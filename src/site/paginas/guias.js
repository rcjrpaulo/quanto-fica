// Guias e o índice deles.
import { esc } from '../../ui/render.js';
import { contaPalavras, extraiFaq } from '../conteudo.js';
import { cartoesCalculadoras, faqLd } from '../layout.js';
import { avaliaConteudo, dataBr, lista, organizacao } from './comum.js';

/** Anúncio no meio do texto: antes do terceiro <h2>, se houver bloco configurado. */
function comAnuncio(texto, ad) {
  if (!ad) return texto;
  let n = 0;
  return texto.replace(/<h2/g, m => (++n === 3 ? ad + m : m));
}

function paginaGuia(site, g, prontos) {
  const { ctx } = site;
  const caminho = `/guias/${g.slug}/`;
  const faq = extraiFaq(g.corpoHtml);
  const rel = lista(g.meta.relacionadas);
  const outros = prontos.filter(x => x.slug !== g.slug && lista(g.meta.guias).includes(x.slug));
  const corpo = `<article class="prosa">
<div class="abre"><span class="selo-ano">Guia · atualizado em ${dataBr(g.meta.atualizado || ctx.hoje)}</span><h1>${g.meta.h1 || g.meta.titulo}</h1><p class="lide">${g.meta.resumo || ''}</p></div>
${comAnuncio(g.corpoHtml, site.anuncio('guia'))}
<p class="assinatura">Por <strong>Equipe ${esc(site.cfg.nome)}</strong>. Os exemplos numéricos deste guia são calculados pelos mesmos módulos das calculadoras do site, com a tabela de ${ctx.ano}. Conteúdo informativo: não substitui orientação de contador ou advogado.</p>
</article>
${site.afiliados('guia-' + g.slug)}
${rel.length ? `<section class="secao"><h2>Faça a sua conta</h2>${cartoesCalculadoras(site, rel)}</section>` : ''}
${outros.length ? `<section class="secao"><h2>Continue lendo</h2><ul class="grade">${outros.map(x => `<li><a class="cartao" href="${site.url('/guias/' + x.slug + '/')}"><strong>${esc(x.meta.h1 || x.meta.titulo)}</strong><span>${esc(x.meta.resumo || '')}</span></a></li>`).join('')}</ul></section>` : ''}
${site.apoie()}`;
  return {
    caminho,
    palavras: g.palavras,
    html: site.pagina({
      caminho,
      titulo: g.meta.titulo,
      descricao: g.meta.descricao,
      tipoOg: 'article',
      migalhas: [
        ['/guias/', 'Guias'],
        [caminho, g.meta.h1 || g.meta.titulo],
      ],
      corpo,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: g.meta.h1 || g.meta.titulo,
          description: g.meta.descricao,
          inLanguage: 'pt-BR',
          datePublished: g.meta.publicado || ctx.hoje,
          dateModified: g.meta.atualizado || ctx.hoje,
          mainEntityOfPage: site.abs(caminho),
          image: site.abs('/og.png'),
          author: { '@type': 'Organization', name: 'Equipe ' + site.cfg.nome, url: site.abs('/sobre/') },
          publisher: organizacao(site),
        },
        faqLd(faq),
      ].filter(Boolean),
    }),
  };
}

export function paginasGuias(site, guias) {
  const { ctx } = site;
  const prontos = guias.map(g => {
    const { meta, corpo } = avaliaConteudo(site, g, `conteudo/guias/${g.slug}.html`);
    return { ...g, meta, corpoHtml: corpo, palavras: contaPalavras(corpo) };
  });
  const paginas = prontos.map(g => paginaGuia(site, g, prontos));
  const ordenados = [...prontos].sort((a, b) => Number(a.meta.ordem || 99) - Number(b.meta.ordem || 99));
  paginas.push({
    caminho: '/guias/',
    html: site.pagina({
      caminho: '/guias/',
      titulo: `Guias trabalhistas de ${ctx.ano}: INSS, IR, rescisão, férias, 13º e mais`,
      descricao: `${prontos.length} guias diretos, com exemplos de conta: como é calculado o INSS, o IR na fonte e a isenção até R$ 5 mil, direitos na demissão, férias, 13º, FGTS, MEI e CLT x PJ.`,
      migalhas: [['/guias/', 'Guias']],
      corpo: `<div class="abre"><h1>Guias</h1><p class="lide">Textos diretos para entender a conta antes de fazer. Todo exemplo usa a tabela de ${ctx.ano} e é calculado pelas mesmas fórmulas das calculadoras.</p></div><ul class="grade">${ordenados
        .map(
          g =>
            `<li><a class="cartao grande" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.titulo)}</strong><span>${esc(g.meta.resumo || g.meta.descricao)}</span></a></li>`
        )
        .join('')}</ul>`,
    }),
  });
  return { paginas, prontos: ordenados };
}
