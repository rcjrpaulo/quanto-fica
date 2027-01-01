// Guides and their index.
import { esc } from '../../ui/render.js';
import { countWords, extractFaq } from '../content.js';
import { calculatorCards, faqLd } from '../layout.js';
import { evaluateContent, formatDateBr, list, organization } from './common.js';

/** Ad in the middle of the text: before the third <h2>, if there is a configured block. */
function withAd(text, ad) {
  if (!ad) return text;
  let n = 0;
  return text.replace(/<h2/g, m => (++n === 3 ? ad + m : m));
}

function guidePage(site, g, rendered) {
  const { ctx } = site;
  const path = `/guias/${g.slug}/`;
  const faq = extractFaq(g.bodyHtml);
  const rel = list(g.meta.related);
  const others = rendered.filter(x => x.slug !== g.slug && list(g.meta.guides).includes(x.slug));
  const body = `<article class="prose">
<div class="intro"><span class="year-badge">Guia · atualizado em ${formatDateBr(g.meta.updated || ctx.today)}</span><h1>${g.meta.h1 || g.meta.title}</h1><p class="lead">${g.meta.summary || ''}</p></div>
${withAd(g.bodyHtml, site.adSlot('guide'))}
<p class="byline">Por <strong>Equipe ${esc(site.cfg.name)}</strong>. Os exemplos numéricos deste guia são calculados pelos mesmos módulos das calculadoras do site, com a tabela de ${ctx.year}. Conteúdo informativo: não substitui orientação de contador ou advogado.</p>
</article>
${site.affiliates('guia-' + g.slug)}
${rel.length ? `<section class="section"><h2>Faça a sua conta</h2>${calculatorCards(site, rel)}</section>` : ''}
${others.length ? `<section class="section"><h2>Continue lendo</h2><ul class="grid">${others.map(x => `<li><a class="card" href="${site.url('/guias/' + x.slug + '/')}"><strong>${esc(x.meta.h1 || x.meta.title)}</strong><span>${esc(x.meta.summary || '')}</span></a></li>`).join('')}</ul></section>` : ''}
${site.supportBlock()}`;
  return {
    path,
    words: g.words,
    html: site.page({
      path,
      title: g.meta.title,
      description: g.meta.description,
      ogType: 'article',
      breadcrumbs: [
        ['/guias/', 'Guias'],
        [path, g.meta.h1 || g.meta.title],
      ],
      body,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: g.meta.h1 || g.meta.title,
          description: g.meta.description,
          inLanguage: 'pt-BR',
          datePublished: g.meta.published || ctx.today,
          dateModified: g.meta.updated || ctx.today,
          mainEntityOfPage: site.abs(path),
          image: site.abs('/og.png'),
          author: { '@type': 'Organization', name: 'Equipe ' + site.cfg.name, url: site.abs('/sobre/') },
          publisher: organization(site),
        },
        faqLd(faq),
      ].filter(Boolean),
    }),
  };
}

export function guidePages(site, guides) {
  const { ctx } = site;
  const rendered = guides.map(g => {
    const { meta, body } = evaluateContent(site, g, `conteudo/guias/${g.slug}.html`);
    return { ...g, meta, bodyHtml: body, words: countWords(body) };
  });
  const pages = rendered.map(g => guidePage(site, g, rendered));
  const sorted = [...rendered].sort((a, b) => Number(a.meta.order || 99) - Number(b.meta.order || 99));
  pages.push({
    path: '/guias/',
    html: site.page({
      path: '/guias/',
      title: `Guias trabalhistas de ${ctx.year}: INSS, IR, rescisão, férias, 13º e mais`,
      description: `${rendered.length} guias diretos, com exemplos de conta: como é calculado o INSS, o IR na fonte e a isenção até R$ 5 mil, direitos na demissão, férias, 13º, FGTS, MEI e CLT x PJ.`,
      breadcrumbs: [['/guias/', 'Guias']],
      body: `<div class="intro"><h1>Guias</h1><p class="lead">Textos diretos para entender a conta antes de fazer. Todo exemplo usa a tabela de ${ctx.year} e é calculado pelas mesmas fórmulas das calculadoras.</p></div><ul class="grid">${sorted
        .map(
          g =>
            `<li><a class="card large" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.title)}</strong><span>${esc(g.meta.summary || g.meta.description)}</span></a></li>`
        )
        .join('')}</ul>`,
    }),
  });
  return { pages, rendered: sorted };
}
