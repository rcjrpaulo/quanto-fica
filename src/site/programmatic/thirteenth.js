// "13th salary for someone who earns R$ X" and the table of the 13th by salary.
import { brl, shortBrl, plural } from '../../calc/util.js';
import { netSalary } from '../../calc/salary.js';
import { thirteenthSalary } from '../../calc/thirteenth.js';
import { renderThirteenth, table } from '../../ui/render.js';
import { pageFrame, simpleTablePage, label, shortLabel, tableBadge, neighbors } from './common.js';
import { inssText, irrfText } from './texts.js';

/** Proportional 13th, from 12 months worked down to 1. */
function rowsByMonth(e, t) {
  return Array.from({ length: 12 }, (_, k) => {
    const x = thirteenthSalary({ salary: e.value, months: 12 - k }, t);
    return {
      className: k === 0 ? 'total' : '',
      cells: [
        `${12 - k} ${plural(12 - k, 'mês', 'meses')}`,
        brl(x.gross),
        brl(x.firstInstallment),
        brl(x.inss.value),
        brl(x.irrf.value),
        brl(x.secondInstallment),
        brl(x.net),
      ],
    };
  });
}

function rowsWithDependents(e, t) {
  return [0, 1, 2].map(d => {
    const x = thirteenthSalary({ salary: e.value, dependents: d }, t);
    return [
      d === 0 ? 'Sem dependentes' : `${d} ${plural(d, 'dependente', 'dependentes')}`,
      brl(x.irrf.value),
      brl(x.secondInstallment),
      brl(x.net),
    ];
  });
}

function neighborRows(site, e, i, list, t) {
  return neighbors(list, i).map(x => {
    const y = thirteenthSalary({ salary: x.value }, t);
    return {
      className: x === e ? 'total' : '',
      cells: [
        x === e ? brl(x.value) : `<a href="${site.url('/decimo-terceiro/' + x.slug + '/')}">${brl(x.value)}</a>`,
        brl(y.firstInstallment),
        brl(y.secondInstallment),
        brl(y.net),
      ],
    };
  });
}

function thirteenthQuestions(e, r, t) {
  const v = label(e);
  return [
    {
      question: `Qual o valor do 13º de quem ganha ${v} em ${t.year}?`,
      answer: `Trabalhando o ano inteiro, o 13º bruto é de ${brl(r.gross)} e o líquido de ${brl(r.net)}: ${brl(r.firstInstallment)} na 1ª parcela e ${brl(r.secondInstallment)} na 2ª, já com os descontos de INSS (${brl(r.inss.value)})${r.irrf.value > 0 ? ` e IR (${brl(r.irrf.value)})` : ''}.`,
    },
    {
      question: `Quando o 13º é pago?`,
      answer: `A 1ª parcela deve ser paga entre 1º de fevereiro e 30 de novembro; a 2ª, até 20 de dezembro. Quem pede em janeiro pode receber a 1ª parcela junto com as férias.`,
    },
    {
      question: `Por que a 2ª parcela de quem ganha ${v} é menor que a primeira?`,
      answer: `Porque todos os descontos caem na 2ª parcela. A 1ª é metade do bruto (${brl(r.firstInstallment)}), sem desconto; na 2ª saem o INSS de ${brl(r.inss.value)}${r.irrf.value > 0 ? ` e o IR de ${brl(r.irrf.value)}` : ''}, calculados sobre o 13º inteiro.`,
    },
    {
      question: `Trabalhei só parte do ano. Quanto recebo?`,
      answer: `O 13º é proporcional: 1/12 do salário para cada mês em que você trabalhou 15 dias ou mais. Com 6 meses, por exemplo, o bruto é de ${brl(thirteenthSalary({ salary: e.value, months: 6 }, t).gross)}.`,
    },
  ];
}

export function thirteenthPage(site, e, i, list, t) {
  const path = `/decimo-terceiro/${e.slug}/`;
  const r = thirteenthSalary({ salary: e.value }, t);
  const monthly = netSalary({ gross: e.value }, t);
  const body = `<section class="result" aria-label="Conta completa">${renderThirteenth(r, t)}</section>
<p class="mt"><a class="button" href="${site.url('/decimo-terceiro/')}?salario=${e.value}&amp;ano=${t.year}">Refazer com seus dados</a></p>
<section class="section prose"><h2>Como a conta é feita</h2>
<p>O 13º de quem trabalhou os 12 meses é igual a um salário bruto: ${brl(r.gross)}. A primeira parcela é metade disso, ${brl(r.firstInstallment)}, paga sem nenhum desconto.</p>
<p>${inssText(r.inss, t, '13º')}</p>
<p>${irrfText(r.irrf, t, '13º')}</p>
<p>A segunda parcela é o que falta: ${brl(r.gross)} − ${brl(r.firstInstallment)} − ${brl(r.inss.value)}${r.irrf.value > 0 ? ` − ${brl(r.irrf.value)}` : ''} = <strong>${brl(r.secondInstallment)}</strong>. Os descontos do 13º são calculados à parte do salário de dezembro, que continua com o líquido normal de ${brl(monthly.net)}.</p></section>
<section class="section prose"><h2>13º proporcional: quem não trabalhou o ano todo</h2>
<p>Cada mês com pelo menos 15 dias de trabalho vale 1/12. Veja o valor para cada quantidade de meses, com salário de ${brl(e.value)}:</p>
${table(['Meses trabalhados', 'Bruto', '1ª parcela', 'INSS', 'IR', '2ª parcela', 'Líquido total'], rowsByMonth(e, t), { label: '13º proporcional' })}</section>
<section class="section prose"><h2>Com dependentes</h2>
${table(['Situação', 'IR do 13º', '2ª parcela', 'Líquido total'], rowsWithDependents(e, t), { label: '13º com dependentes' })}
<p>Horas extras, comissões e adicionais habituais entram no 13º pela média do ano. Se for o seu caso, informe a média na calculadora.</p></section>
<section class="section prose"><h2>Salários próximos</h2>
${table(['Salário', '1ª parcela', '2ª parcela', 'Líquido total'], neighborRows(site, e, i, list, t), { label: '13º de salários próximos' })}
<p><a href="${site.url('/decimo-terceiro/tabela/')}">Ver o 13º de todos os valores</a> · <a href="${site.url('/salario-liquido/' + (e.minimum ? 'salario-minimo' : e.slug) + '/')}">Salário líquido de ${shortLabel(e)}</a> · <a href="${site.url('/ferias/' + e.slug + '/')}">Férias de quem ganha ${shortLabel(e)}</a></p></section>`;
  return pageFrame(site, {
    t,
    path,
    badge: tableBadge(t),
    h1: e.minimum
      ? `13º de quem ganha um salário mínimo em ${t.year}`
      : `13º salário de quem ganha ${shortBrl(e.value)} em ${t.year}`,
    lead: `Com salário de <strong>${brl(e.value)}</strong> e o ano inteiro trabalhado, o 13º líquido é de <strong>${brl(r.net)}</strong>: ${brl(r.firstInstallment)} na primeira parcela (até 30 de novembro) e ${brl(r.secondInstallment)} na segunda (até 20 de dezembro).`,
    title: `13º de quem ganha ${e.minimum ? 'salário mínimo' : shortBrl(e.value)} em ${t.year}: 1ª e 2ª parcelas`,
    description: `13º salário para quem ganha ${brl(e.value)} em ${t.year}: 1ª parcela de ${brl(r.firstInstallment)}, 2ª de ${brl(r.secondInstallment)}, descontos de INSS e IR explicados e tabela proporcional por meses trabalhados.`,
    breadcrumbs: [
      ['/decimo-terceiro/', '13º salário'],
      [path, e.minimum ? 'Salário mínimo' : shortBrl(e.value)],
    ],
    body,
    faq: thirteenthQuestions(e, r, t),
    related: ['decimo-terceiro', 'ferias', 'salario-liquido', 'rescisao'],
  });
}

export function thirteenthTablePage(site, list, t) {
  return simpleTablePage(site, list, t, {
    slug: 'decimo-terceiro',
    name: '13º salário',
    h1: `Tabela do 13º salário ${t.year} por faixa de salário`,
    lead: `Valor da 1ª e da 2ª parcela do 13º para ${list.length} salários, já com INSS e Imposto de Renda de ${t.year}.`,
    title: `Tabela do 13º salário ${t.year}: 1ª e 2ª parcelas por salário`,
    description: `Tabela do 13º salário de ${t.year} para ${list.length} valores de salário: 1ª parcela, descontos de INSS e IR, 2ª parcela e total líquido.`,
    intro: `<p>Valores para quem trabalhou os 12 meses do ano e não tem dependentes. A 1ª parcela é metade do salário, sem descontos; INSS e IR saem inteiros da 2ª. Clique no salário para ver a conta e a tabela proporcional por meses trabalhados.</p>`,
    headers: ['Salário', '1ª parcela', 'INSS', 'IR', '2ª parcela', 'Líquido total'],
    columns: e => {
      const r = thirteenthSalary({ salary: e.value }, t);
      return [brl(r.firstInstallment), brl(r.inss.value), brl(r.irrf.value), brl(r.secondInstallment), brl(r.net)];
    },
    related: ['decimo-terceiro', 'salario-liquido', 'ferias'],
  });
}
