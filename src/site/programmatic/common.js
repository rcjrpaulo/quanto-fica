// What the per-amount pages have in common: list of amounts, labels, frame and table by salary.
import { brl, shortBrl } from '../../calc/util.js';
import { table } from '../../ui/render.js';
import { ESTIMATE_NOTICE, calculatorCards, faqHtml, faqLd, sourcesHtml } from '../layout.js';
import { countWords } from '../content.js';

const range = (from, upTo, step) =>
  Array.from({ length: Math.floor((upTo - from) / step) + 1 }, (_, i) => from + i * step);
export const SALARY_AMOUNTS = [...range(1800, 15000, 100), ...range(15500, 30000, 500)];
export const AMOUNTS_BY_500 = range(2000, 30000, 500);
export const TERMINATION_GRID = {
  salaries: [2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000, 10000],
  years: [1, 2, 3, 5, 10],
};

export const entries = (values, t) => [
  { slug: 'salario-minimo', value: t.minimumWage.monthly, minimum: true },
  ...values.map(v => ({ slug: String(v), value: v, minimum: false })),
];
export const label = e => (e.minimum ? 'um salário mínimo' : shortBrl(e.value));
export const shortLabel = e => (e.minimum ? `salário mínimo (${brl(e.value)})` : shortBrl(e.value));
export const neighbors = (list, i, n = 2) => list.slice(Math.max(0, i - n), i + n + 1);
export const closest = (list, value) =>
  list.reduce((a, b) => (Math.abs(b.value - value) < Math.abs(a.value - value) ? b : a));

export function redirect(site, from, to) {
  return {
    path: from,
    redirect: true,
    excludeFromSitemap: true,
    html: `<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8">${site.securityMetas}<title>Redirecionando…</title><link rel="canonical" href="${site.abs(to)}"><meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0; url=${site.url(to)}"></head><body><p>Esta página mudou para <a href="${site.url(to)}">${site.abs(to)}</a>.</p></body></html>\n`,
  };
}

export function pageFrame(site, o) {
  const body = `<div class="intro"><span class="year-badge">${o.badge}</span><h1>${o.h1}</h1><p class="lead">${o.lead}</p></div>
${o.body}
<p class="estimate">${ESTIMATE_NOTICE}</p>
${site.adSlot('programmatic')}
${faqHtml(o.faq)}
<section class="section"><h2>Faça a conta com os seus dados</h2>${calculatorCards(site, o.related)}</section>
${sourcesHtml(o.t, o.sources || ['minimumWage', 'inss', 'irrf'])}`;
  return {
    path: o.path,
    words: countWords(body),
    html: site.page({
      path: o.path,
      title: o.title,
      description: o.description,
      breadcrumbs: o.breadcrumbs,
      body,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: o.title,
          url: site.abs(o.path),
          description: o.description,
          inLanguage: 'pt-BR',
          isPartOf: { '@type': 'WebSite', name: site.cfg.name, url: site.abs('/') },
        },
        faqLd(o.faq),
      ].filter(Boolean),
    }),
  };
}

/** Badge at the top of the page: the year of the table and, when applicable, the provisional INSS notice. */
export const tableBadge = t => `Tabela de ${t.year}${t.inss.provisional ? ' · INSS provisório' : ''}`;

export function simpleTablePage(site, list, t, o) {
  const rows = list.map(e => [
    `<a href="${site.url(`/${o.slug}/${e.slug}/`)}">${e.minimum ? brl(e.value) + ' (mínimo)' : brl(e.value)}</a>`,
    ...o.columns(e),
  ]);
  const path = `/${o.slug}/tabela/`;
  return pageFrame(site, {
    t,
    path,
    badge: tableBadge(t),
    h1: o.h1,
    lead: o.lead,
    title: o.title,
    description: o.description,
    breadcrumbs: [
      [`/${o.slug}/`, o.name],
      [path, 'Tabela por salário'],
    ],
    body: `<section class="prose wide">${o.intro}${table(o.headers, rows, { label: o.title })}</section>`,
    related: o.related,
  });
}
