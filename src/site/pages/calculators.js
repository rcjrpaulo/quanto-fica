// Index of the calculators and the page of each one.
import { esc } from '../../ui/render.js';
import { CALCULATORS, CATEGORIES, resultHtml } from '../../ui/calculators.js';
import { calculatorForm } from '../form.js';
import { countWords, extractFaq } from '../content.js';
import { ESTIMATE_NOTICE, calculatorCards, faqLd, sourcesHtml } from '../layout.js';
import { evaluateContent, list, organization } from './common.js';

export function calculatorIndexPage(site) {
  const groups = Object.entries(CATEGORIES)
    .map(
      ([cat, name]) =>
        `<h2>${esc(name)}</h2>${calculatorCards(
          site,
          Object.keys(CALCULATORS).filter(s => CALCULATORS[s].category === cat)
        )}`
    )
    .join('');
  const total = Object.keys(CALCULATORS).length;
  return {
    path: '/calculadoras/',
    html: site.page({
      path: '/calculadoras/',
      title: `Todas as calculadoras trabalhistas e financeiras de ${site.ctx.year}`,
      description: `Lista das ${total} calculadoras do ${site.cfg.name}: salário líquido, rescisão, férias, 13º, hora extra, FGTS, seguro-desemprego, INSS, IRRF, CLT x PJ, MEI e finanças.`,
      breadcrumbs: [['/calculadoras/', 'Calculadoras']],
      body: `<div class="intro"><h1>Todas as calculadoras</h1><p class="lead">${total} calculadoras com a conta explicada e a tabela de ${site.ctx.year}. Escolha a sua:</p></div>${groups}`,
    }),
  };
}

export function calculatorPage(site, slug, content, extras, guides) {
  const { ctx } = site;
  const def = CALCULATORS[slug];
  const t = ctx.t;
  const defaultCtx = { t, today: ctx.today, base: site.base, tables: ctx.tables };
  const form = calculatorForm(slug, def, { ...defaultCtx, year: ctx.year }, ctx.tables);
  const result = resultHtml(slug, form.raw, t, defaultCtx);
  const { meta, body: bodyText } = evaluateContent(site, content, `conteudo/calculadoras/${slug}.html`);
  const faq = extractFaq(bodyText);
  const related = list(meta.related);
  const relatedGuides = list(meta.guides)
    .map(g => guides.find(x => x.slug === g))
    .filter(Boolean);
  const provisional = (def.sections || []).some(s => t[s] && t[s].provisional);
  const badge = def.sections
    ? `<span class="year-badge">Tabela de ${ctx.year}${provisional ? ' · parte provisória' : ''}</span>`
    : '';
  const body = `<div class="intro">${badge}<h1>${meta.h1}</h1><p class="lead">${meta.summary}</p></div>
<div class="calc">
${form.html}
<section id="result" class="result" aria-label="Resultado do cálculo">${result}</section>
</div>
<p id="status" class="sr-only" aria-live="polite"></p>
<p class="estimate">${ESTIMATE_NOTICE}</p>
${site.adSlot('result')}
<article class="prose section">${bodyText}</article>
${extras || ''}
${site.affiliates(slug)}
${related.length ? `<section class="section"><h2>Calculadoras relacionadas</h2>${calculatorCards(site, related)}</section>` : ''}
${relatedGuides.length ? `<section class="section"><h2>Para entender melhor</h2><ul class="grid">${relatedGuides.map(g => `<li><a class="card" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.title)}</strong><span>${esc(g.meta.summary || '')}</span></a></li>`).join('')}</ul></section>` : ''}
${def.sections ? sourcesHtml(t, [...new Set(['minimumWage', ...def.sections, ...(meta.sources ? list(meta.sources) : [])])]) : ''}
${site.supportBlock()}`;
  const path = `/${slug}/`;
  return {
    path,
    words: countWords(bodyText),
    html: site.page({
      path,
      title: meta.title,
      description: meta.description,
      breadcrumbs: [
        ['/calculadoras/', 'Calculadoras'],
        [path, def.name],
      ],
      body,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: meta.h1,
          url: site.abs(path),
          description: meta.description,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Qualquer (navegador)',
          inLanguage: 'pt-BR',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
          publisher: organization(site),
        },
        faqLd(faq),
      ].filter(Boolean),
    }),
  };
}
