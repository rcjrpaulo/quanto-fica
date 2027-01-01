// Result screens for the self-employed: CLT x PJ and MEI.
import { brl, shortBrl, num, pct, plural } from '../../calc/util.js';
import { MEI_ACTIVITIES } from '../../calc/mei.js';
import { provisionalNotice, error, esc, note, step, receipt, table, resultHeader } from './parts.js';

function strategyName(c) {
  if (c.strategy === 'factor-r')
    return `Pró-labore de ${brl(c.proLabore)} (28% do faturamento) para ficar no Anexo III`;
  if (c.strategy === 'minimum-pro-labore') return `Pró-labore de um salário mínimo, no Anexo V`;
  if (c.strategy === 'annex-iii') return `Atividade do Anexo III, pró-labore de ${brl(c.proLabore)}`;
  return `Pró-labore informado de ${brl(c.proLabore)} → Anexo ${c.annex}`;
}

/** The two annual receipts side by side, with the winning side marked. */
function cltPjReceipts(r, t) {
  const c = r.clt;
  const p = r.pj.best;
  return `<div class="side-by-side"><div class="${r.winner === 'clt' ? 'chosen' : ''}">${receipt(
    'CLT — pacote de 12 meses',
    [
      ['Salário líquido de 11 meses', brl(c.monthlyNet * 11), { type: 'plus', detail: `${brl(c.monthlyNet)} por mês` }],
      ['Férias líquidas com 1/3', brl(c.netVacation), { type: 'plus' }],
      ['13º líquido', brl(c.netThirteenth), { type: 'plus' }],
      ['FGTS depositado', brl(c.annualFgts), { type: 'plus', detail: 'fica na Caixa' }],
      c.annualBenefits > 0 && [
        'Benefícios',
        brl(c.annualBenefits),
        { type: 'plus', detail: 'valor que você informou × 12' },
      ],
      ['Total no ano', brl(c.annualPackage), { type: 'total' }],
      ['Média por mês', brl(c.monthlyPackage), { type: 'total' }],
    ]
  )}</div><div class="${r.winner === 'pj' ? 'chosen' : ''}">${receipt(`PJ no Simples (Anexo ${p.annex}) — 12 meses`, [
    ['Faturamento', brl(p.rbt12), { type: 'plus', detail: `${brl(p.revenue)} × ${p.billedMonths} meses` }],
    ['DAS do Simples', brl(p.annualDas), { type: 'minus', detail: `${pct(p.simples.effectiveRate, 2)} efetivo` }],
    [
      'INSS do pró-labore',
      brl(p.proLaboreInss * 12),
      { type: 'minus', detail: `${pct(t.simples.proLaboreInss)} de ${brl(p.proLabore)}` },
    ],
    ['IR do pró-labore', brl(p.proLaboreIrrf * 12), { type: 'minus', detail: p.proLaboreIrrf > 0 ? '' : 'isento' }],
    [
      'Contador e outros custos',
      brl(p.annualFixedCosts),
      { type: 'minus', detail: `${brl(p.accountant + p.otherCosts)} por mês` },
    ],
    p.dividendTax > 0 && [
      'IR sobre lucros acima de R$ 50 mil/mês',
      brl(p.dividendTax),
      { type: 'minus', detail: pct(t.irrf.dividends.rate) },
    ],
    ['Sobra no ano', brl(p.annualNet), { type: 'total' }],
    ['Média por mês', brl(p.monthlyNet), { type: 'total' }],
  ])}</div></div>`;
}

function simplesNotes(r) {
  const p = r.pj.best;
  let body = note(
    `Receita dos últimos 12 meses considerada: ${brl(p.rbt12)}. Alíquota nominal da ${p.simples.bracket}ª faixa do Anexo ${p.annex}: ${pct(p.simples.nominalRate)}, parcela a deduzir ${brl(p.simples.deduction)}. Alíquota efetiva: ${pct(p.simples.effectiveRate, 2)}. Fator R (pró-labore ÷ receita): ${pct(p.factorR, 1)}.`
  );
  if (r.pj.alternatives.length > 1) {
    body += table(
      ['Estratégia', 'DAS/mês', 'INSS + IR do pró-labore/mês', 'Sobra/mês'],
      r.pj.alternatives.map(a => ({
        className: a === p ? 'total' : '',
        cells: [strategyName(a), brl(a.monthlyDas), brl(a.proLaboreInss + a.proLaboreIrrf), brl(a.monthlyNet)],
      })),
      { label: 'Estratégias de pró-labore' }
    );
    body += note('Com pró-labore automático, o site testa as duas estratégias e fica com a que sobra mais.');
  } else body += note(strategyName(p) + '.');
  if (p.simples.aboveLimit)
    body += note(
      'Atenção: esse faturamento passa do limite do Simples Nacional. A conta acima não vale; a empresa teria de ir para Lucro Presumido ou Real.',
      'highlight'
    );
  return body;
}

const CLT_PJ_SIMPLIFICATIONS = `<div class="notice" role="note"><strong>O que esta comparação simplifica:</strong><ul>
<li>PJ aqui é empresa de um sócio no Simples Nacional, prestando serviços. MEI, Lucro Presumido e atividades do Anexo IV têm outra conta.</li>
<li>O lado CLT não inclui multa de 40% do FGTS, aviso prévio nem seguro-desemprego, que só existem numa demissão, nem benefícios que você não informou.</li>
<li>O PJ contribui para o INSS sobre o pró-labore; se ele for menor que o salário CLT, a aposentadoria e os auxílios também serão menores.</li>
<li>PJ não recebe quando não trabalha: férias, feriados prolongados, doença. Use o campo "meses faturados por ano" para simular.</li>
<li>Faturamento constante nos 12 meses, sem ISS retido diferente, sem estado ou município com regra própria.</li>
<li>Trabalhar como PJ com subordinação, horário e exclusividade pode ser vínculo de emprego disfarçado. Esta conta não avalia isso.</li></ul></div>`;

export function renderCltPj(r, t) {
  if (r.clt.salary <= 0 || r.pj.best.revenue <= 0)
    return error('Informe o salário CLT e o faturamento mensal como PJ.');
  const c = r.clt;
  const p = r.pj.best;
  let h = provisionalNotice(t, ['inss', 'irrf']);
  const sentence =
    r.winner === 'tie'
      ? 'As duas opções empatam'
      : r.winner === 'pj'
        ? `PJ rende ${brl(Math.abs(r.monthlyDifference))} a mais por mês`
        : `CLT rende ${brl(Math.abs(r.monthlyDifference))} a mais por mês`;
  h += resultHeader(
    `CLT de ${shortBrl(c.salary)} × PJ de ${shortBrl(p.revenue)} em ${t.year}`,
    sentence,
    `na média do ano, já contando 13º, férias, FGTS e benefícios do lado CLT`
  );
  h += cltPjReceipts(r, t);
  h += note(
    `<strong>Ponto de equilíbrio:</strong> para empatar com esse pacote CLT, o PJ precisaria faturar cerca de <strong>${shortBrl(r.equivalentRevenue)} por mês</strong> (${num(r.equivalentRatio, 2)} vezes o salário bruto), com os mesmos custos informados.`,
    'highlight'
  );
  h += step('Como o imposto do PJ foi calculado', brl(p.monthlyDas) + ' de DAS/mês', simplesNotes(r));
  return h + CLT_PJ_SIMPLIFICATIONS;
}

export const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function renderMei(r, t) {
  const d = r.das;
  const l = r.limit;
  let h = provisionalNotice(t, ['mei']);
  const hasNewSalary = d.cbsIbs > 0;
  h += resultHeader(
    `DAS do MEI em ${t.year} · ${esc(MEI_ACTIVITIES[d.activity])}${d.trucker ? ' · MEI Caminhoneiro' : ''}`,
    brl(hasNewSalary ? d.totalWithCbsIbs : d.total) + ' por mês',
    hasNewSalary
      ? `${brl(d.total)} até a competência de ${MONTH_NAMES[d.cbsIbsStartMonth - 2]} · vence no dia 20 do mês seguinte`
      : `${brl(d.annual)} no ano · vence todo dia 20`
  );
  h += receipt('Composição do boleto', [
    [`INSS (${pct(d.inssRate)} do salário mínimo de ${brl(t.minimumWage.monthly)})`, brl(d.inss), { type: 'plus' }],
    d.icms > 0 && ['ICMS (comércio e indústria)', brl(d.icms), { type: 'plus', detail: 'valor fixo' }],
    d.iss > 0 && ['ISS (serviços)', brl(d.iss), { type: 'plus', detail: 'valor fixo' }],
    hasNewSalary && [
      `CBS + IBS (a partir de ${MONTH_NAMES[d.cbsIbsStartMonth - 1]})`,
      brl(d.cbsIbs),
      { type: 'plus', detail: 'reforma tributária' },
    ],
    ['DAS mensal', brl(hasNewSalary ? d.totalWithCbsIbs : d.total), { type: 'total' }],
    ['Total em 12 meses', brl(d.annual), { type: 'info' }],
  ]);
  const statusTexts = {
    within: `Você usou ${pct(l.used, 1)} do limite. Ainda pode faturar ${brl(l.remaining)} neste ano.`,
    'within-tolerance': `Você passou do limite em ${brl(l.excess)}, mas dentro da tolerância de ${pct(t.mei.tolerance)}. Paga um DAS complementar sobre o excesso e deixa de ser MEI a partir de 1º de janeiro do ano seguinte.`,
    'above-tolerance': `Você passou do limite em mais de ${pct(t.mei.tolerance)} (${brl(l.excess)} de excesso). O desenquadramento é retroativo ao início do ano (ou à abertura), com imposto recalculado como microempresa. Procure um contador.`,
  };
  h += receipt('Limite de faturamento', [
    [
      l.months === 12 ? 'Limite do ano' : `Limite proporcional (${l.months} ${plural(l.months, 'mês', 'meses')})`,
      brl(l.limit),
      {
        type: 'info',
        detail: l.months === 12 ? `média de ${brl(l.limit / 12)} por mês` : `${brl(l.monthlyLimit)} × ${l.months}`,
      },
    ],
    [`Teto com a tolerância de ${pct(t.mei.tolerance)}`, brl(l.toleranceLimit), { type: 'info' }],
    l.billed > 0 && ['Faturado até agora', brl(l.billed), { type: 'info' }],
    l.billed > 0 && ['Quanto ainda pode faturar', brl(l.remaining), { type: 'total' }],
  ]);
  if (l.billed > 0) h += note(statusTexts[l.status], l.status === 'within' ? '' : 'highlight');
  h += note(
    'O DAS é devido todo mês, mesmo sem faturamento. Com ele em dia você mantém a cobertura do INSS (aposentadoria por idade, auxílio por incapacidade, salário-maternidade).'
  );
  return h;
}
