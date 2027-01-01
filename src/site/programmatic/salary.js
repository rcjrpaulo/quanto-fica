// "Net salary of R$ X" and the table with all the amounts.
import { roundTo, brl, shortBrl, num, pct, plural } from '../../calc/util.js';
import { grossFromNet, employerCost, netSalary } from '../../calc/salary.js';
import { annualClt } from '../../calc/vacation.js';
import { esc, renderNetSalary, receipt, table } from '../../ui/render.js';
import { entries, closest, pageFrame, label, shortLabel, tableBadge, AMOUNTS_BY_500, neighbors } from './common.js';
import { inssText, irrfText } from './texts.js';

function salaryPath(e, t, currentYear) {
  return t.year === currentYear ? `/salario-liquido/${e.slug}/` : `/salario-liquido/${t.year}/${e.slug}/`;
}

function rowsWithDependents(e, t) {
  return [0, 1, 2, 3].map(d => {
    const x = netSalary({ gross: e.value, dependents: d }, t);
    return [
      d === 0 ? 'Sem dependentes' : `${d} ${plural(d, 'dependente', 'dependentes')}`,
      brl(x.inss.value),
      brl(x.irrf.value),
      brl(x.net),
    ];
  });
}

/** Neighboring salaries in the list, with the row of the page itself highlighted. */
function neighborRows(site, e, i, list, t) {
  return neighbors(list, i).map(x => {
    const y = netSalary({ gross: x.value }, t);
    const name = x.minimum ? `${brl(x.value)} (mínimo)` : brl(x.value);
    return {
      className: x === e ? 'total' : '',
      cells: [
        x === e ? name : `<a href="${site.url(salaryPath(x, t, site.ctx.year))}">${name}</a>`,
        brl(y.inss.value),
        brl(y.irrf.value),
        brl(y.net),
        pct(y.effectiveRate, 2),
      ],
    };
  });
}

/** How much of the next raise increment actually reaches the pocket. */
function incrementText(e, next, r, t) {
  if (!next) return '';
  const y = netSalary({ gross: next.value }, t);
  const grossDifference = next.value - e.value;
  const netDifference = roundTo(y.net - r.net);
  return `<p>Repare no degrau: passar de ${brl(e.value)} para ${brl(next.value)} são ${brl(grossDifference)} a mais no bruto, mas ${brl(netDifference)} a mais no líquido. De cada real de aumento nessa faixa, cerca de ${pct(netDifference / grossDifference, 0)} chega ao bolso.</p>`;
}

/** "E em <outro ano>?" section, comparing the same calculation in the two tables. */
function otherYearBlock(site, e, r, t, other) {
  if (!other) return '';
  const otherEntry = e.minimum ? { ...e, value: other.minimumWage.monthly } : e;
  const ro = netSalary({ gross: otherEntry.value }, other);
  const difference = roundTo(ro.net - r.net);
  const before = other.year < t.year;
  return `<section class="section prose"><h2>E em ${other.year}?</h2><p>${
    e.minimum
      ? `Em ${other.year} o salário mínimo ${before ? 'era' : 'é'} de ${brl(otherEntry.value)}, com líquido de ${brl(ro.net)}.`
      : `Com a tabela de ${other.year}, os mesmos ${brl(e.value)} brutos ${before ? 'rendiam' : 'rendem'} ${brl(ro.net)} líquidos${difference === 0 ? ', o mesmo valor' : ` — ${brl(Math.abs(difference))} ${difference > 0 ? 'a mais' : 'a menos'} por mês`}.`
  } ${
    e.minimum
      ? ''
      : difference === 0
        ? 'As faixas que atingem esse salário não mudaram entre os dois anos.'
        : `A diferença vem do INSS: a primeira faixa acompanha o salário mínimo, que ${before ? 'subiu' : 'sobe'} de um ano para o outro, e isso muda quanto do salário cai na alíquota mais baixa.`
  }${other.inss.provisional || t.inss.provisional ? ` A tabela do INSS de ${other.inss.provisional ? other.year : t.year} ainda é provisória.` : ''} <a href="${site.url(salaryPath(otherEntry, other, site.ctx.year))}">Ver a conta de ${other.year}</a>.</p></section>`;
}

function salaryQuestions(e, t, { r, annual, workHours, hourly }) {
  const v = label(e);
  return [
    {
      question: `Quanto é o salário líquido de quem ganha ${v} em ${t.year}?`,
      answer: `${brl(r.net)} por mês, para quem não tem dependentes nem outros descontos: ${brl(e.value)} de bruto menos ${brl(r.inss.value)} de INSS${r.irrf.value > 0 ? ` e ${brl(r.irrf.value)} de Imposto de Renda` : ' (não há Imposto de Renda na fonte)'}.`,
    },
    {
      question: `Quem ganha ${v} paga Imposto de Renda em ${t.year}?`,
      answer:
        r.irrf.value > 0
          ? `Sim: ${brl(r.irrf.value)} por mês na fonte, o equivalente a ${pct(r.irrf.effectiveRate, 2)} do salário bruto.${r.irrf.reduction.value > 0 ? ` Esse valor já considera a redução de ${brl(r.irrf.reduction.value)} da Lei 15.270/2025.` : ''}`
          : r.irrf.taxBeforeReduction > 0
            ? `Não. Pela tabela o imposto seria de ${brl(r.irrf.taxBeforeReduction)}, mas a Lei 15.270/2025 zera o IR na fonte de quem recebe até ${brl(t.irrf.reduction.exemptionLimit)} por mês.`
            : `Não. Depois do desconto simplificado ou das deduções, a base de cálculo fica abaixo de ${brl(t.irrf.brackets[0].upTo)}, que é o limite de isenção da tabela mensal.`,
    },
    {
      question: `Qual o desconto de INSS de quem ganha ${v}?`,
      answer: `${brl(r.inss.value)} por mês em ${t.year}, o que corresponde a ${pct(r.inss.effectiveRate, 2)} do salário. O cálculo é progressivo: cada alíquota (de 7,5% a 14%) incide só sobre a parte do salário que cai na sua faixa.`,
    },
    {
      question: `Quanto a empresa deposita de FGTS para um salário de ${v}?`,
      answer: `${brl(r.fgts)} por mês (${pct(t.fgts.rate)} do bruto), além de ${pct(t.fgts.rate)} sobre o 13º e sobre o terço de férias: cerca de ${brl(annual.annualFgts)} por ano. O FGTS não é descontado do salário.`,
    },
    {
      question: `Quanto vale a hora de trabalho de quem ganha ${v}?`,
      answer: `${brl(hourly)}, dividindo o salário por ${workHours.monthlyDivisor} (divisor da jornada de ${workHours.weeklyHours} horas semanais). Uma hora extra com 50% vale ${brl(hourly * (1 + t.labor.overtimeRate))}.`,
    },
  ];
}

function salaryBody(site, e, t, { r, annual, generalCost, simplesCost, inverse, hourly, isCurrent, comparison }) {
  const dependentsMatter = netSalary({ gross: e.value, dependents: 3 }, t).net !== r.net;
  const prov = t.inss.provisional;
  const e500 = closest(entries(AMOUNTS_BY_500, t), e.value);
  return `<section class="result" aria-label="Conta completa">${renderNetSalary(r, t)}</section>
<p class="mt"><a class="button" href="${site.url('/salario-liquido/')}?bruto=${e.value}&amp;ano=${t.year}">Refazer com dependentes e outros descontos</a></p>
<section class="section prose"><h2>Como a conta é feita</h2>
<p>${inssText(r.inss, t)}</p>
<p>${irrfText(r.irrf, t)}</p>
<p>No fim: ${brl(e.value)} − ${brl(r.inss.value)}${r.irrf.value > 0 ? ` − ${brl(r.irrf.value)}` : ''} = <strong>${brl(r.net)}</strong>. Vale-transporte, plano de saúde, pensão e outros descontos do seu holerite saem depois disso.</p>
${prov ? `<p><strong>Tabela provisória:</strong> ${esc(t.inss.provisionalNote)}</p>` : ''}</section>
<section class="section prose"><h2>Com dependentes</h2>
${table(['Situação', 'INSS', 'IR na fonte', 'Líquido'], rowsWithDependents(e, t), { label: 'Líquido conforme o número de dependentes' })}
<p>${dependentsMatter ? `Cada dependente abate ${brl(t.irrf.dependentDeduction)} da base do Imposto de Renda. O INSS não muda.` : `Nesta faixa de salário os dependentes não alteram o líquido: o Imposto de Renda já é zero sem eles.`}</p></section>
<section class="section prose"><h2>Quanto isso dá no ano</h2>
${receipt('', [
  ['11 meses de salário líquido', brl(r.net * 11), { type: 'plus', detail: `${brl(r.net)} × 11` }],
  [
    'Férias de 30 dias com 1/3 (líquido)',
    brl(annual.vacation.net),
    { type: 'plus', detail: `bruto de ${brl(annual.vacation.gross)}` },
  ],
  ['13º salário (líquido)', brl(annual.thirteenth.net), { type: 'plus' }],
  ['Total líquido no ano', brl(annual.annualNet), { type: 'total' }],
  ['Média por mês', brl(annual.averageMonthlyNet), { type: 'info' }],
])}
<p>Em 12 meses o bruto soma ${brl(annual.annualGross)} (12 salários, o 13º e o terço de férias). INSS e IR ficam com ${brl(annual.annualInss + annual.annualIrrf)}, ou ${pct(annual.annualEffectiveRate, 2)} do total. Por dia, o salário equivale a ${brl(e.value / 30)}; por hora, a ${brl(hourly)}.</p></section>
<section class="section prose"><h2>FGTS e custo para a empresa</h2>
${receipt('', [
  ['Salário bruto', brl(e.value), { type: 'info' }],
  ['FGTS do mês', brl(r.fgts), { type: 'info', detail: `${pct(t.fgts.rate)}, pago pela empresa` }],
  [
    'Custo mensal em empresa do Simples Nacional',
    brl(simplesCost.total),
    { type: 'info', detail: `${num(simplesCost.factor, 2)} × o salário` },
  ],
  [
    'Custo mensal em empresa fora do Simples',
    brl(generalCost.total),
    { type: 'info', detail: `${num(generalCost.factor, 2)} × o salário` },
  ],
])}
<p>O custo aproximado soma salário, FGTS e a reserva mensal para 13º e férias com 1/3. Fora do Simples entram ainda ${pct(generalCost.employerRate, 1)} de encargos sobre a folha (INSS patronal de ${pct(t.employer.employerInss)}, seguro de acidente de ${pct(t.employer.rat)} e ${pct(t.employer.thirdParties, 1)} de contribuições a terceiros). Não inclui vale-transporte, vale-refeição, plano de saúde nem provisão para rescisão.</p></section>
<section class="section prose"><h2>Comparação com salários próximos</h2>
${table(['Bruto', 'INSS', 'IR', 'Líquido', 'Descontos'], comparison.neighbors, { label: 'Salários próximos' })}
${comparison.increment}
<p><a href="${site.url(isCurrent ? '/salario-liquido/tabela/' : `/salario-liquido/${t.year}/`)}">Ver a tabela completa de salário líquido de ${t.year}</a>.</p></section>
${comparison.otherYear}
<section class="section prose"><h2>E para receber ${brl(e.value)} líquidos?</h2>
<p>O caminho inverso: para sobrar ${brl(inverse.detail.net)} depois de INSS e IR, o salário bruto precisa ser de <strong>${brl(inverse.gross)}</strong> em ${t.year} (${brl(inverse.detail.inss.value)} de INSS e ${brl(inverse.detail.irrf.value)} de IR). Faça a conta para outro valor na <a href="${site.url('/salario-bruto/')}">calculadora de bruto a partir do líquido</a>.</p>
<p>Veja também: <a href="${site.url('/decimo-terceiro/' + e500.slug + '/')}">13º de quem ganha ${shortLabel(e500)}</a> · <a href="${site.url('/ferias/' + e500.slug + '/')}">férias de quem ganha ${shortLabel(e500)}</a> · <a href="${site.url('/rescisao/exemplos/')}">exemplos de rescisão</a>.</p></section>`;
}

export function salaryPage(site, e, i, list, t, other) {
  const { ctx } = site;
  const isCurrent = t.year === ctx.year;
  const path = salaryPath(e, t, ctx.year);
  const r = netSalary({ gross: e.value }, t);
  const annual = annualClt({ gross: e.value }, t);
  const generalCost = employerCost(e.value, t, 'general');
  const simplesCost = employerCost(e.value, t, 'simples');
  const inverse = grossFromNet({ net: e.value }, t);
  const workHours =
    t.year === ctx.year ? ctx.workHours : { monthlyDivisor: t.labor.monthlyDivisor, weeklyHours: t.labor.weeklyHours };
  const hourly = roundTo(e.value / workHours.monthlyDivisor);
  const irrfPhrase = r.irrf.value > 0 ? `${brl(r.irrf.value)} de Imposto de Renda` : 'sem Imposto de Renda na fonte';

  const h1 = e.minimum
    ? `Salário mínimo líquido em ${t.year}: quanto sobra de ${brl(e.value)}`
    : `Salário líquido de ${shortBrl(e.value)} em ${t.year}`;
  const lead = `Quem tem salário bruto de <strong>${brl(e.value)}</strong> em ${t.year} recebe <strong>${brl(r.net)}</strong> líquidos por mês, sem dependentes: ${brl(r.inss.value)} de INSS e ${irrfPhrase}. Os descontos obrigatórios levam ${pct(r.effectiveRate, 2)} do bruto.`;

  const body = salaryBody(site, e, t, {
    r,
    annual,
    generalCost,
    simplesCost,
    inverse,
    hourly,
    isCurrent,
    comparison: {
      neighbors: neighborRows(site, e, i, list, t),
      increment: incrementText(e, list[i + 1], r, t),
      otherYear: otherYearBlock(site, e, r, t, other),
    },
  });
  return pageFrame(site, {
    t,
    path,
    badge: tableBadge(t),
    h1,
    lead,
    title: e.minimum
      ? `Salário mínimo líquido em ${t.year}: ${brl(r.net)} de ${brl(e.value)}`
      : `Salário líquido de ${shortBrl(e.value)} em ${t.year}: ${brl(r.net)}`,
    description: `Quem ganha ${brl(e.value)} brutos em ${t.year} recebe ${brl(r.net)} líquidos: ${brl(r.inss.value)} de INSS e ${r.irrf.value > 0 ? brl(r.irrf.value) + ' de IR' : 'IR isento'}. Conta faixa por faixa, 13º, férias, FGTS e custo para a empresa.`,
    breadcrumbs: [
      ['/salario-liquido/', 'Salário líquido'],
      ...(isCurrent ? [] : [[`/salario-liquido/${t.year}/`, String(t.year)]]),
      [path, e.minimum ? 'Salário mínimo' : shortBrl(e.value)],
    ],
    body,
    faq: salaryQuestions(e, t, { r, annual, workHours, hourly }),
    related: ['salario-liquido', 'salario-bruto', 'decimo-terceiro', 'ferias'],
  });
}

export function salaryTablePage(site, list, t) {
  const { ctx } = site;
  const isCurrent = t.year === ctx.year;
  const path = isCurrent ? '/salario-liquido/tabela/' : `/salario-liquido/${t.year}/`;
  const rows = list.map(e => {
    const r = netSalary({ gross: e.value }, t);
    return [
      `<a href="${site.url(salaryPath(e, t, ctx.year))}">${e.minimum ? brl(e.value) + ' (mínimo)' : brl(e.value)}</a>`,
      brl(r.inss.value),
      brl(r.irrf.value),
      brl(r.net),
      pct(r.effectiveRate, 2),
    ];
  });
  const red = t.irrf.reduction;
  const others = ctx.years.filter(a => a !== t.year);
  const body = `<section class="prose wide">
<p>A tabela abaixo mostra o desconto de INSS, o Imposto de Renda na fonte e o salário líquido para ${list.length} valores de salário bruto, do mínimo (${brl(t.minimumWage.monthly)}) até ${brl(list[list.length - 1].value)}, sempre para quem não tem dependentes. Clique no valor para abrir a conta completa, com cada faixa.</p>
<p>Três marcos ajudam a ler os números de ${t.year}: até ${brl(red.exemptionLimit)} de salário bruto o IR na fonte é zero; entre ${brl(red.exemptionLimit)} e ${brl(red.partialLimit)} o imposto tem uma redução que diminui aos poucos; e acima de ${brl(t.inss.ceiling)} o INSS para de crescer, porque atinge o teto.</p>
${t.inss.provisional ? `<div class="notice" role="note"><strong>Tabela provisória de ${t.year}.</strong> ${esc(t.inss.provisionalNote)}</div>` : ''}
${table(['Salário bruto', 'INSS', 'IR na fonte', 'Salário líquido', 'Descontos'], rows, { label: `Salário líquido ${t.year}`, caption: `Salário líquido em ${t.year}, sem dependentes` })}
<p>${others.map(a => `<a href="${site.url(a === ctx.year ? '/salario-liquido/tabela/' : `/salario-liquido/${a}/`)}">Ver a tabela de ${a}</a>`).join(' · ')}</p></section>`;
  return pageFrame(site, {
    t,
    path,
    badge: tableBadge(t),
    h1: `Tabela de salário líquido ${t.year}: do mínimo a ${shortBrl(list[list.length - 1].value)}`,
    lead: `Quanto sobra de cada salário bruto em ${t.year}, depois de INSS e Imposto de Renda. Valores de ${shortBrl(100)} em ${shortBrl(100)} até ${shortBrl(15000)} e de ${shortBrl(500)} em ${shortBrl(500)} até ${shortBrl(30000)}.`,
    title: `Tabela de salário líquido ${t.year}: bruto, INSS, IR e líquido`,
    description: `Tabela com o salário líquido de ${list.length} valores em ${t.year}: desconto de INSS, Imposto de Renda na fonte e quanto sobra, do salário mínimo a ${shortBrl(list[list.length - 1].value)}.`,
    breadcrumbs: [
      ['/salario-liquido/', 'Salário líquido'],
      [path, isCurrent ? 'Tabela por valor' : String(t.year)],
    ],
    body,
    related: ['salario-liquido', 'salario-bruto', 'inss', 'irrf'],
  });
}
