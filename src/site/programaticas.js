// Páginas geradas por valor: "salário líquido de R$ X", "13º de quem ganha R$ X", "férias de quem ganha R$ X"
// e "rescisão de quem ganha R$ X com N anos". Aqui fica a lista de páginas; cada tipo mora em programaticas/.
import { brlCurto } from '../calc/util.js';
import { entradas, GRADE_RESCISAO, redireciona, VALORES_500, VALORES_SALARIO } from './programaticas/comum.js';
import { paginaSalario, paginaTabelaSalario } from './programaticas/salario.js';
import { paginaDecimo, paginaTabelaDecimo } from './programaticas/decimo.js';
import { paginaFerias, paginaTabelaFerias } from './programaticas/ferias.js';
import { paginaExemplosRescisao, paginaRescisao } from './programaticas/rescisao.js';

export function paginasProgramaticas(site) {
  const { ctx } = site;
  const t = ctx.t;
  const paginas = [];

  // salário líquido: ano vigente no endereço curto; os outros anos em /salario-liquido/<ano>/
  for (const ano of ctx.anos) {
    const tb = ctx.tabelas[ano];
    const lista = entradas(VALORES_SALARIO, tb);
    const outro = ctx.tabelas[ano === ctx.ano ? (ctx.tabelas[ano + 1] ? ano + 1 : ano - 1) : ctx.ano] || null;
    lista.forEach((e, i) =>
      paginas.push(paginaSalario(site, e, i, lista, tb, outro && outro.ano !== ano ? outro : null))
    );
    paginas.push(paginaTabelaSalario(site, lista, tb));
    if (ano === ctx.ano) {
      // endereços com o ano vigente apontam para o endereço curto (que sempre mostra o ano corrente)
      paginas.push(redireciona(site, `/salario-liquido/${ano}/`, '/salario-liquido/tabela/'));
      for (const e of lista)
        paginas.push(redireciona(site, `/salario-liquido/${ano}/${e.slug}/`, `/salario-liquido/${e.slug}/`));
    }
  }

  const lista500 = entradas(VALORES_500, t);
  lista500.forEach((e, i) => paginas.push(paginaDecimo(site, e, i, lista500, t)));
  paginas.push(paginaTabelaDecimo(site, lista500, t));
  lista500.forEach((e, i) => paginas.push(paginaFerias(site, e, i, lista500, t)));
  paginas.push(paginaTabelaFerias(site, lista500, t));

  const listaResc = entradas(GRADE_RESCISAO.salarios, t);
  for (const e of listaResc)
    for (const a of GRADE_RESCISAO.anos) paginas.push(paginaRescisao(site, e, a, listaResc, t));
  paginas.push(paginaExemplosRescisao(site, listaResc, t));
  return paginas;
}

/** Bloco de links para as páginas por valor, mostrado dentro das calculadoras. */
export function extrasCalculadora(site, slug) {
  const t = site.ctx.t;
  const chips = itens =>
    `<ul class="etiquetas">${itens.map(([p, n]) => `<li><a href="${site.url(p)}">${n}</a></li>`).join('')}</ul>`;
  if (slug === 'salario-liquido') {
    const escolhidos = [
      2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 7500, 8000, 10000, 12000, 15000, 20000, 30000,
    ];
    return `<section class="secao"><h2>Salário líquido por valor em ${t.ano}</h2>${chips([['/salario-liquido/salario-minimo/', 'Salário mínimo'], ...escolhidos.map(v => [`/salario-liquido/${v}/`, brlCurto(v)]), ['/salario-liquido/tabela/', 'Tabela completa →']])}</section>`;
  }
  if (slug === 'decimo-terceiro' || slug === 'ferias') {
    const escolhidos = [2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 15000];
    return `<section class="secao"><h2>${slug === 'ferias' ? 'Férias' : '13º'} por salário em ${t.ano}</h2>${chips([[`/${slug}/salario-minimo/`, 'Salário mínimo'], ...escolhidos.map(v => [`/${slug}/${v}/`, brlCurto(v)]), [`/${slug}/tabela/`, 'Tabela completa →']])}</section>`;
  }
  if (slug === 'rescisao') {
    return `<section class="secao"><h2>Exemplos prontos de rescisão</h2>${chips([...[2000, 3000, 5000].flatMap(v => [1, 3, 5].map(a => [`/rescisao/${v}-reais-${a}-${a === 1 ? 'ano' : 'anos'}/`, `${brlCurto(v)}, ${a} ${a === 1 ? 'ano' : 'anos'}`])), ['/rescisao/exemplos/', 'Todos os exemplos →']])}</section>`;
  }
  return '';
}
