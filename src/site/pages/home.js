// Home page.
import { brl, shortBrl, pct } from '../../calc/util.js';
import { esc } from '../../ui/render.js';
import { CALCULATORS, CATEGORIES } from '../../ui/calculators.js';
import { calculatorCards } from '../layout.js';
import { organization } from './common.js';

/** "O que mudou" (what changed) items: only the comparisons that the available tables allow. */
function newsItems(site, newSalary, oldValue) {
  const { ctx } = site;
  const t = ctx.t;
  const news = [];
  if (oldValue) {
    news.push(
      `<li><b>${brl(newSalary.minimumWage.monthly)}</b><span>Salário mínimo de ${newSalary.year} (era ${brl(oldValue.minimumWage.monthly)} em ${oldValue.year}: +${pct(newSalary.minimumWage.monthly / oldValue.minimumWage.monthly - 1, 2)}). <a href="${site.url('/guias/salario-minimo-2027/')}">O que muda</a></span></li>`
    );
  }
  news.push(
    `<li><b>${shortBrl(t.irrf.reduction.exemptionLimit)}</b><span>Quem ganha até esse valor por mês não paga IR na fonte desde janeiro de 2026; até ${shortBrl(t.irrf.reduction.partialLimit)} o imposto é reduzido. <a href="${site.url('/guias/imposto-de-renda-na-fonte/')}">Como funciona</a></span></li>`
  );
  news.push(
    `<li><b>${ctx.workHours.weeklyHours} horas</b><span>Jornada semanal máxima em vigor, com dois dias de descanso. O divisor da hora passou para ${ctx.workHours.monthlyDivisor}. <a href="${site.url('/hora-extra/')}">Calcular hora extra</a></span></li>`
  );
  if (newSalary.mei.annualLimit !== (oldValue || newSalary).mei.annualLimit) {
    news.push(
      `<li><b>${shortBrl(newSalary.mei.annualLimit)}</b><span>Novo limite de faturamento do MEI em ${newSalary.year} (era ${shortBrl(oldValue.mei.annualLimit)}). <a href="${site.url('/mei/')}">Ver DAS e limite</a></span></li>`
    );
  }
  return news;
}

/** All the calculators by category, with the text that the page search uses. */
function searchableGroups(site) {
  return Object.entries(CATEGORIES)
    .map(([cat, name]) => {
      const items = Object.entries(CALCULATORS)
        .filter(([, d]) => d.category === cat)
        .map(
          ([slug, d]) =>
            `<li data-search="${esc(d.name + ' ' + d.short + ' ' + name)}"><a class="card" href="${site.url('/' + slug + '/')}"><strong>${esc(d.name)}</strong><span>${esc(d.short)}</span></a></li>`
        )
        .join('');
      return `<div data-group><h3>${esc(name)}</h3><ul class="grid">${items}</ul></div>`;
    })
    .join('');
}

export function homePage(site, guides) {
  const { ctx } = site;
  const t = ctx.t;
  const newSalary = ctx.tables[ctx.year + 1] || t;
  const oldValue = ctx.tables[newSalary.year - 1];
  const featured = Object.keys(CALCULATORS).filter(s => CALCULATORS[s].featured);
  const body = `<section class="hero">
<div>
<span class="year-badge">Tabelas de ${ctx.year} · salário mínimo ${brl(t.minimumWage.monthly)}</span>
<h1>Do seu salário, <em>quanto fica</em> no fim?</h1>
<p class="lead">Calculadoras trabalhistas que mostram a conta inteira: cada faixa do INSS, cada passo do Imposto de Renda, com a tabela do ano e a fonte oficial.</p>
<ul class="promises"><li>Conta passo a passo</li><li>Tabelas de ${ctx.years.join(' e ')}</li><li>Sem cadastro</li><li>Nada sai do seu aparelho</li></ul>
</div>
<form class="form-sheet" action="${site.url('/salario-liquido/')}" method="get">
<h2>Salário líquido em 10 segundos</h2>
<div class="field"><label for="home-gross">Salário bruto mensal</label><div class="input-group"><span aria-hidden="true">R$</span><input type="text" inputmode="decimal" id="home-gross" name="bruto" placeholder="5.000,00" autocomplete="off" required></div></div>
<button class="button full-width" type="submit">Ver quanto fica</button>
<p class="note">Abre a calculadora completa com INSS, IR, FGTS e a conta faixa por faixa.</p>
</form>
</section>
<section class="section" aria-labelledby="h-featured"><h2 id="h-featured">Mais usadas</h2>${calculatorCards(site, featured, 'large')}</section>
<section class="section" aria-labelledby="h-news"><h2 id="h-news">O que mudou para ${newSalary.year}</h2><ul class="news">${newsItems(site, newSalary, oldValue).join('')}</ul></section>
<section class="section" id="calculadoras" aria-labelledby="h-all"><h2 id="h-all">Todas as calculadoras</h2>
<div class="search"><label for="search" class="sr-only">Buscar calculadora</label><input type="search" id="search" data-filter placeholder="Buscar: rescisão, férias, MEI, juros…" autocomplete="off"></div>
${searchableGroups(site)}<p id="search-empty" hidden>Nenhuma calculadora com esse nome. Veja a <a href="${site.url('/calculadoras/')}">lista completa</a>.</p></section>
<section class="section" aria-labelledby="h-guides"><h2 id="h-guides">Guias para entender a conta</h2><ul class="grid">${guides
    .slice(0, 6)
    .map(
      g =>
        `<li><a class="card" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.title)}</strong><span>${esc(g.meta.summary || g.meta.description)}</span></a></li>`
    )
    .join('')}</ul><p class="mt"><a href="${site.url('/guias/')}">Ver todos os ${guides.length} guias</a></p></section>
<section class="section prose" aria-labelledby="h-trust"><h2 id="h-trust">Por que dá para confiar na conta</h2>
<p>A maioria das calculadoras entrega só o número final. Aqui cada resultado vem com a conta aberta: quanto do seu salário caiu em cada faixa do INSS, qual caminho deu menos Imposto de Renda (deduções legais ou desconto simplificado) e como a redução para quem ganha até ${shortBrl(t.irrf.reduction.partialLimit)} foi aplicada. Assim você confere com o holerite linha por linha.</p>
<p>Os valores de lei não ficam espalhados no código: estão em uma tabela por ano, com a norma que fixou cada número. Quando uma tabela ainda não foi publicada, a página avisa que é provisória. Veja as <a href="${site.url('/tabelas/')}">tabelas e fontes</a>.</p>
<p>O site não pede cadastro, e o que você digita fica só no seu navegador.</p></section>
${site.supportBlock()}`;
  return {
    path: '/',
    html: site.page({
      path: '/',
      title: `${site.cfg.name}: calculadoras de salário líquido, rescisão, férias e 13º (${ctx.year})`,
      withoutBrand: true,
      description: `Calcule salário líquido, rescisão, férias, 13º, hora extra, FGTS e seguro-desemprego com a tabela de ${ctx.year}. Conta explicada faixa por faixa, sem cadastro.`,
      body,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: site.cfg.name,
          url: site.abs('/'),
          inLanguage: 'pt-BR',
          description: 'Calculadoras trabalhistas e financeiras com a conta explicada passo a passo.',
        },
        { '@context': 'https://schema.org', ...organization(site) },
      ],
    }),
  };
}
