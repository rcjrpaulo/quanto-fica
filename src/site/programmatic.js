// Pages generated per amount: "net salary of R$ X", "13th salary for someone who earns R$ X", "vacation for someone
// who earns R$ X" and "termination for someone who earns R$ X with N years". The list of pages lives here; each type lives in programmatic/.
import { shortBrl } from '../calc/util.js';
import { entries, TERMINATION_GRID, redirect, AMOUNTS_BY_500, SALARY_AMOUNTS } from './programmatic/common.js';
import { salaryPage, salaryTablePage } from './programmatic/salary.js';
import { thirteenthPage, thirteenthTablePage } from './programmatic/thirteenth.js';
import { vacationPage, vacationTablePage } from './programmatic/vacation.js';
import { terminationExamplesPage, terminationPage } from './programmatic/termination.js';

export function programmaticPages(site) {
  const { ctx } = site;
  const t = ctx.t;
  const pages = [];

  // net salary: current year at the short address; the other years at /salario-liquido/<year>/
  for (const year of ctx.years) {
    const yearTable = ctx.tables[year];
    const list = entries(SALARY_AMOUNTS, yearTable);
    const other = ctx.tables[year === ctx.year ? (ctx.tables[year + 1] ? year + 1 : year - 1) : ctx.year] || null;
    list.forEach((e, i) =>
      pages.push(salaryPage(site, e, i, list, yearTable, other && other.year !== year ? other : null))
    );
    pages.push(salaryTablePage(site, list, yearTable));
    if (year === ctx.year) {
      // addresses with the current year point to the short address (which always shows the current year)
      pages.push(redirect(site, `/salario-liquido/${year}/`, '/salario-liquido/tabela/'));
      for (const e of list)
        pages.push(redirect(site, `/salario-liquido/${year}/${e.slug}/`, `/salario-liquido/${e.slug}/`));
    }
  }

  const entriesBy500 = entries(AMOUNTS_BY_500, t);
  entriesBy500.forEach((e, i) => pages.push(thirteenthPage(site, e, i, entriesBy500, t)));
  pages.push(thirteenthTablePage(site, entriesBy500, t));
  entriesBy500.forEach((e, i) => pages.push(vacationPage(site, e, i, entriesBy500, t)));
  pages.push(vacationTablePage(site, entriesBy500, t));

  const terminationEntries = entries(TERMINATION_GRID.salaries, t);
  for (const e of terminationEntries)
    for (const a of TERMINATION_GRID.years) pages.push(terminationPage(site, e, a, terminationEntries, t));
  pages.push(terminationExamplesPage(site, terminationEntries, t));
  return pages;
}

/** Block of links to the per-amount pages, shown inside the calculators. */
export function calculatorExtras(site, slug) {
  const t = site.ctx.t;
  const chips = items =>
    `<ul class="tags">${items.map(([p, n]) => `<li><a href="${site.url(p)}">${n}</a></li>`).join('')}</ul>`;
  if (slug === 'salario-liquido') {
    const chosen = [
      2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 7500, 8000, 10000, 12000, 15000, 20000, 30000,
    ];
    return `<section class="section"><h2>Salário líquido por valor em ${t.year}</h2>${chips([['/salario-liquido/salario-minimo/', 'Salário mínimo'], ...chosen.map(v => [`/salario-liquido/${v}/`, shortBrl(v)]), ['/salario-liquido/tabela/', 'Tabela completa →']])}</section>`;
  }
  if (slug === 'decimo-terceiro' || slug === 'ferias') {
    const chosen = [2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 15000];
    return `<section class="section"><h2>${slug === 'ferias' ? 'Férias' : '13º'} por salário em ${t.year}</h2>${chips([[`/${slug}/salario-minimo/`, 'Salário mínimo'], ...chosen.map(v => [`/${slug}/${v}/`, shortBrl(v)]), [`/${slug}/tabela/`, 'Tabela completa →']])}</section>`;
  }
  if (slug === 'rescisao') {
    return `<section class="section"><h2>Exemplos prontos de rescisão</h2>${chips([...[2000, 3000, 5000].flatMap(v => [1, 3, 5].map(a => [`/rescisao/${v}-reais-${a}-${a === 1 ? 'ano' : 'anos'}/`, `${shortBrl(v)}, ${a} ${a === 1 ? 'ano' : 'anos'}`])), ['/rescisao/exemplos/', 'Todos os exemplos →']])}</section>`;
  }
  return '';
}
