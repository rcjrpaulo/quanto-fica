// "Vacation for someone who earns R$ X" and the vacation table by salary.
import { roundTo, brl, shortBrl } from '../../calc/util.js';
import { netSalary } from '../../calc/salary.js';
import { vacation } from '../../calc/vacation.js';
import { renderVacation, receipt, table } from '../../ui/render.js';
import { pageFrame, simpleTablePage, label, shortLabel, tableBadge, neighbors } from './common.js';
import { inssText, irrfText } from './texts.js';

function rowsByDays(e, t) {
  return [30, 20, 15, 10].map(d => {
    const x = vacation({ salary: e.value, days: d }, t);
    return {
      className: d === 30 ? 'total' : '',
      cells: [`${d} dias`, brl(x.vacationAmount), brl(x.third), brl(x.inss.value), brl(x.irrf.value), brl(x.net)],
    };
  });
}

function neighborRows(site, e, i, list, t) {
  return neighbors(list, i).map(x => {
    const y = vacation({ salary: x.value }, t);
    return {
      className: x === e ? 'total' : '',
      cells: [
        x === e ? brl(x.value) : `<a href="${site.url('/ferias/' + x.slug + '/')}">${brl(x.value)}</a>`,
        brl(y.gross),
        brl(y.totalDeductions),
        brl(y.net),
      ],
    };
  });
}

function vacationQuestions(e, r, selling, t) {
  const v = label(e);
  return [
    {
      question: `Quanto recebe de férias quem ganha ${v} em ${t.year}?`,
      answer: `Tirando 30 dias: ${brl(r.vacationAmount)} de férias mais ${brl(r.third)} do terço constitucional, total bruto de ${brl(r.gross)}. Com INSS de ${brl(r.inss.value)}${r.irrf.value > 0 ? ` e IR de ${brl(r.irrf.value)}` : ''}, o líquido é de ${brl(r.net)}.`,
    },
    {
      question: `Vale a pena vender 10 dias de férias ganhando ${v}?`,
      answer: `Financeiramente, o recibo de férias sobe para ${brl(selling.net)} (20 dias de descanso + 10 vendidos), porque o abono de ${brl(selling.cashOut + selling.cashOutThird)} não tem INSS nem IR. Além disso você trabalha e recebe salário pelos 10 dias. O custo é descansar menos.`,
    },
    {
      question: `Quando as férias são pagas?`,
      answer: `Até 2 dias antes do início do descanso. Como é um adiantamento, no mês seguinte o salário vem menor: os dias de férias já foram pagos.`,
    },
    {
      question: `O terço de férias tem desconto?`,
      answer: `Sim. Nas férias tiradas, o terço entra na base do INSS e do IR junto com o valor das férias. Só o abono pecuniário (dias vendidos) e as férias indenizadas na rescisão são isentos.`,
    },
  ];
}

export function vacationPage(site, e, i, list, t) {
  const path = `/ferias/${e.slug}/`;
  const r = vacation({ salary: e.value }, t);
  const selling = vacation({ salary: e.value, days: 20, soldDays: 10 }, t);
  const withThirteenth = vacation({ salary: e.value, advanceThirteenth: true }, t);
  const monthly = netSalary({ gross: e.value }, t);
  const sellingDifference = roundTo(selling.net - r.net);
  const body = `<section class="result" aria-label="Conta completa">${renderVacation(r, t)}</section>
<p class="mt"><a class="button" href="${site.url('/ferias/')}?salario=${e.value}&amp;ano=${t.year}">Refazer com seus dados</a></p>
<section class="section prose"><h2>Como a conta é feita</h2>
<p>Férias de 30 dias valem um salário (${brl(r.vacationAmount)}) mais um terço (${brl(r.third)}): ${brl(r.taxable)} brutos. É sobre esse total que saem os descontos.</p>
<p>${inssText(r.inss, t, 'valor das férias')}</p>
<p>${irrfText(r.irrf, t, 'valor das férias')}</p>
<p>Líquido: ${brl(r.taxable)} − ${brl(r.totalDeductions)} = <strong>${brl(r.net)}</strong>. Para comparar, o salário líquido de um mês normal é de ${brl(monthly.net)}: as férias rendem ${brl(r.net - monthly.net)} a mais, que é o terço depois dos descontos.</p></section>
<section class="section prose"><h2>Vendendo 10 dias (abono pecuniário)</h2>
${receipt('20 dias de descanso + 10 dias vendidos', [
  ['Férias (20 dias)', brl(selling.vacationAmount), { type: 'plus' }],
  ['1/3 constitucional', brl(selling.third), { type: 'plus' }],
  ['Abono pecuniário (10 dias)', brl(selling.cashOut), { type: 'plus', detail: 'isento' }],
  ['1/3 sobre o abono', brl(selling.cashOutThird), { type: 'plus', detail: 'isento' }],
  ['INSS', brl(selling.inss.value), { type: 'minus', detail: `sobre ${brl(selling.taxable)}` }],
  ['Imposto de Renda', brl(selling.irrf.value), { type: 'minus' }],
  ['Líquido a receber', brl(selling.net), { type: 'total' }],
])}
<p>O recibo fica ${brl(sellingDifference)} maior que o das férias de 30 dias, porque os descontos incidem só sobre os 20 dias de descanso. E os 10 dias vendidos são trabalhados e pagos normalmente no salário do mês.</p></section>
<section class="section prose"><h2>Férias em períodos menores</h2>
<p>As férias podem ser divididas em até três períodos, se você concordar: um deles com pelo menos 14 dias e os outros com no mínimo 5 dias cada. Valor de cada período para salário de ${brl(e.value)}:</p>
${table(['Período', 'Férias', '1/3', 'INSS', 'IR', 'Líquido'], rowsByDays(e, t), { label: 'Férias por número de dias' })}
<p>Em períodos menores que 30 dias, o INSS de verdade é calculado sobre tudo o que você recebe no mês (férias + dias trabalhados), então o desconto do recibo pode ser um pouco diferente do mostrado.</p></section>
<section class="section prose"><h2>Com adiantamento do 13º</h2>
<p>Quem pede à empresa em janeiro pode receber a primeira parcela do 13º junto com as férias. Com salário de ${brl(e.value)}, isso soma ${brl(withThirteenth.thirteenthAdvance)} sem desconto, e o recibo vai a <strong>${brl(withThirteenth.net)}</strong>. Em dezembro, a segunda parcela vem menor na mesma medida.</p></section>
<section class="section prose"><h2>Salários próximos</h2>
${table(['Salário', 'Férias + 1/3 (bruto)', 'Descontos', 'Líquido'], neighborRows(site, e, i, list, t), { label: 'Férias de salários próximos' })}
<p><a href="${site.url('/ferias/tabela/')}">Ver as férias de todos os valores</a> · <a href="${site.url('/salario-liquido/' + (e.minimum ? 'salario-minimo' : e.slug) + '/')}">Salário líquido de ${shortLabel(e)}</a> · <a href="${site.url('/decimo-terceiro/' + e.slug + '/')}">13º de quem ganha ${shortLabel(e)}</a></p></section>`;
  return pageFrame(site, {
    t,
    path,
    badge: tableBadge(t),
    h1: e.minimum
      ? `Férias de quem ganha um salário mínimo em ${t.year}`
      : `Férias de quem ganha ${shortBrl(e.value)} em ${t.year}`,
    lead: `Com salário de <strong>${brl(e.value)}</strong>, 30 dias de férias rendem <strong>${brl(r.net)}</strong> líquidos em ${t.year}: ${brl(r.vacationAmount)} de férias, ${brl(r.third)} de terço constitucional e ${brl(r.totalDeductions)} de descontos.`,
    title: `Férias de quem ganha ${e.minimum ? 'salário mínimo' : shortBrl(e.value)} em ${t.year}: valor líquido com 1/3`,
    description: `Valor das férias para salário de ${brl(e.value)} em ${t.year}: ${brl(r.net)} líquidos em 30 dias, ${brl(selling.net)} vendendo 10 dias. INSS, IR, terço e adiantamento do 13º explicados.`,
    breadcrumbs: [
      ['/ferias/', 'Férias'],
      [path, e.minimum ? 'Salário mínimo' : shortBrl(e.value)],
    ],
    body,
    faq: vacationQuestions(e, r, selling, t),
    related: ['ferias', 'decimo-terceiro', 'salario-liquido', 'rescisao'],
  });
}

export function vacationTablePage(site, list, t) {
  return simpleTablePage(site, list, t, {
    slug: 'ferias',
    name: 'Férias',
    h1: `Tabela de férias ${t.year} por faixa de salário`,
    lead: `Valor líquido de 30 dias de férias com o terço constitucional para ${list.length} salários, com a tabela de ${t.year}.`,
    title: `Tabela de férias ${t.year}: valor líquido com 1/3 por salário`,
    description: `Tabela do valor das férias em ${t.year} para ${list.length} salários: férias + 1/3, INSS, IR e líquido de 30 dias, e o líquido vendendo 10 dias.`,
    intro: `<p>Valores para 30 dias de férias, sem dependentes. A última coluna mostra o recibo de quem tira 20 dias e vende 10 (abono pecuniário). Clique no salário para ver a conta completa.</p>`,
    headers: ['Salário', 'Férias + 1/3', 'INSS', 'IR', 'Líquido (30 dias)', 'Líquido vendendo 10 dias'],
    columns: e => {
      const r = vacation({ salary: e.value }, t);
      return [
        brl(r.gross),
        brl(r.inss.value),
        brl(r.irrf.value),
        brl(r.net),
        brl(vacation({ salary: e.value, days: 20, soldDays: 10 }, t).net),
      ];
    },
    related: ['ferias', 'decimo-terceiro', 'salario-liquido'],
  });
}
