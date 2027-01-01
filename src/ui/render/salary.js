// Result screens for the salary: net, gross from net, 13th, vacation and raise.
import { brl, pct } from '../../calc/util.js';
import { inssBlock, irrfBlock } from './taxes.js';
import { provisionalNotice, stackedBar, error, note, step, receipt, resultHeader } from './parts.js';

function salaryReceipt(r) {
  return receipt('Resumo do mês', [
    ['Salário bruto', brl(r.gross), { type: 'plus' }],
    ['INSS', brl(r.inss.value), { type: 'minus', detail: pct(r.inss.effectiveRate, 2) + ' efetivo' }],
    [
      'Imposto de Renda (IRRF)',
      brl(r.irrf.value),
      { type: 'minus', detail: r.irrf.value > 0 ? pct(r.irrf.effectiveRate, 2) + ' efetivo' : 'isento' },
    ],
    r.alimony > 0 && ['Pensão alimentícia', brl(r.alimony), { type: 'minus' }],
    r.otherPayrollDeductions > 0 && ['Outros descontos', brl(r.otherPayrollDeductions), { type: 'minus' }],
    ['Salário líquido', brl(r.net), { type: 'total' }],
  ]);
}

export function renderNetSalary(r, t) {
  if (r.gross <= 0) return error('Informe o salário bruto para ver a conta.');
  let h = provisionalNotice(t, ['inss', 'irrf']);
  h += resultHeader(
    `Salário líquido em ${t.year}`,
    brl(r.net),
    `de ${brl(r.gross)} brutos · INSS e IR levam ${pct(r.effectiveRate, 2)}`
  );
  h += stackedBar([
    { label: 'Líquido', value: r.net, className: 'net' },
    { label: 'INSS', value: r.inss.value, className: 'inss' },
    { label: 'IR', value: r.irrf.value, className: 'irrf' },
    { label: 'Outros', value: r.alimony + r.otherPayrollDeductions, className: 'others' },
  ]);
  h += salaryReceipt(r);
  h += step('1. INSS', brl(r.inss.value), inssBlock(r.inss, t));
  h += step('2. Imposto de Renda na fonte', brl(r.irrf.value), irrfBlock(r.irrf, t));
  h += step(
    '3. Fora do holerite: FGTS',
    brl(r.fgts),
    note(
      `A empresa deposita ${pct(t.fgts.rate)} do bruto na sua conta do FGTS: <strong>${brl(r.fgts)}</strong> por mês. Esse valor não é descontado do salário.`
    ),
    false
  );
  return h;
}

export function renderGrossSalary(r, t) {
  if (r.target <= 0) return error('Informe o salário líquido que você quer receber.');
  const d = r.detail;
  let h = provisionalNotice(t, ['inss', 'irrf']);
  h += resultHeader(
    `Salário bruto necessário em ${t.year}`,
    brl(r.gross),
    `para receber ${brl(d.net)} líquidos por mês`
  );
  h += salaryReceipt(d);
  if (!r.exact)
    h += note(
      `Por causa do arredondamento em centavos, o bruto mais próximo dá ${brl(d.net)} líquidos (diferença de ${brl(Math.abs(r.difference))}).`
    );
  h += note(
    'A conta é feita ao contrário: o site testa valores de bruto até achar o menor que, depois de INSS e IR, chega ao líquido pedido.'
  );
  h += step('1. INSS sobre o bruto encontrado', brl(d.inss.value), inssBlock(d.inss, t));
  h += step('2. Imposto de Renda na fonte', brl(d.irrf.value), irrfBlock(d.irrf, t));
  return h;
}

export function renderThirteenth(r, t) {
  if (r.base <= 0) return error('Informe o salário bruto.');
  if (r.months <= 0) return error('Informe quantos meses você trabalhou no ano (de 1 a 12).');
  let h = provisionalNotice(t, ['inss', 'irrf']);
  h += resultHeader(
    `13º salário líquido em ${t.year}`,
    brl(r.net),
    `${r.months}/12 de ${brl(r.base)} = ${brl(r.gross)} brutos`
  );
  h += receipt('As duas parcelas', [
    ['13º bruto', brl(r.gross), { type: 'plus', detail: `${r.months}/12 avos` }],
    ['1ª parcela (até 30 de novembro)', brl(r.firstInstallment), { type: 'info', detail: 'metade, sem descontos' }],
    ['INSS', brl(r.inss.value), { type: 'minus' }],
    [
      'Imposto de Renda',
      brl(r.irrf.value),
      { type: 'minus', detail: r.irrf.value > 0 ? 'só na 2ª parcela' : 'isento' },
    ],
    r.alimony > 0 && ['Pensão alimentícia', brl(r.alimony), { type: 'minus' }],
    [
      '2ª parcela (até 20 de dezembro)',
      brl(r.secondInstallment),
      { type: 'info', detail: 'bruto − 1ª parcela − descontos' },
    ],
    ['Total líquido das duas parcelas', brl(r.net), { type: 'total' }],
  ]);
  if (r.average > 0) h += note(`A base inclui ${brl(r.average)} de média de horas extras, comissões ou adicionais.`);
  h += step(
    '1. INSS do 13º',
    brl(r.inss.value),
    inssBlock(r.inss, t, '13º') +
      note('O INSS do 13º é calculado separado do salário de dezembro, sobre o valor cheio do 13º.')
  );
  h += step(
    '2. Imposto de Renda do 13º',
    brl(r.irrf.value),
    irrfBlock(r.irrf, t, { subject: '13º' }) +
      note(
        'O IR do 13º é "exclusivo na fonte": é calculado sozinho, sem somar com o salário, e não entra no ajuste da declaração anual.'
      )
  );
  return h;
}

export function renderVacation(r, t) {
  if (r.base <= 0) return error('Informe o salário bruto.');
  let h = provisionalNotice(t, ['inss', 'irrf']);
  h += resultHeader(
    `Valor líquido das férias em ${t.year}`,
    brl(r.net),
    `${r.days} dias de descanso${r.soldDays ? ` + ${r.soldDays} dias vendidos` : ''}${r.thirteenthAdvance ? ' + adiantamento do 13º' : ''}`
  );
  h += receipt('Recibo de férias', [
    [`Férias (${r.days} dias)`, brl(r.vacationAmount), { type: 'plus', detail: `${brl(r.base)} ÷ 30 × ${r.days}` }],
    ['1/3 constitucional', brl(r.third), { type: 'plus' }],
    r.soldDays > 0 && [
      `Abono pecuniário (${r.soldDays} dias vendidos)`,
      brl(r.cashOut),
      { type: 'plus', detail: 'isento de INSS e IR' },
    ],
    r.soldDays > 0 && ['1/3 sobre o abono', brl(r.cashOutThird), { type: 'plus', detail: 'isento' }],
    r.thirteenthAdvance > 0 && [
      'Adiantamento da 1ª parcela do 13º',
      brl(r.thirteenthAdvance),
      { type: 'plus', detail: 'metade do salário, sem desconto' },
    ],
    ['INSS', brl(r.inss.value), { type: 'minus', detail: `sobre ${brl(r.taxable)}` }],
    ['Imposto de Renda', brl(r.irrf.value), { type: 'minus', detail: r.irrf.value > 0 ? '' : 'isento' }],
    r.alimony > 0 && ['Pensão alimentícia', brl(r.alimony), { type: 'minus' }],
    ['Líquido a receber', brl(r.net), { type: 'total' }],
  ]);
  h += note(
    'O pagamento deve cair até 2 dias antes do início das férias. No mês da volta, o salário vem menor, porque os dias de férias já foram pagos adiantados.'
  );
  h += step('1. INSS das férias', brl(r.inss.value), inssBlock(r.inss, t, 'valor'));
  h += step(
    '2. Imposto de Renda das férias',
    brl(r.irrf.value),
    irrfBlock(r.irrf, t, { subject: 'férias + 1/3' }) +
      note(
        'O IR das férias é calculado separado do salário do mês. Aplicamos aqui a redução da Lei 15.270/2025 sobre o valor das férias, que é a leitura adotada pelos sistemas de folha; a Receita não publicou orientação específica para férias.'
      )
  );
  return h;
}

export function renderRaise(r) {
  if (r.current <= 0) return error('Informe o salário atual.');
  let h = resultHeader(
    r.mode === 'percentage' ? 'Percentual de aumento' : 'Novo salário',
    r.mode === 'percentage' ? pct(r.percentage, 2) : brl(r.newSalary),
    `de ${brl(r.current)} para ${brl(r.newSalary)} (${r.difference >= 0 ? '+' : '−'}${brl(Math.abs(r.difference))})`
  );
  h += receipt('Conta', [
    ['Salário atual', brl(r.current), { type: 'info' }],
    [
      'Reajuste',
      pct(r.percentage, 2),
      { type: 'info', detail: r.mode === 'percentage' ? `${brl(r.newSalary)} ÷ ${brl(r.current)} − 1` : '' },
    ],
    ['Diferença por mês', brl(r.difference), { type: 'info' }],
    ['Novo salário', brl(r.newSalary), { type: 'total' }],
    ['Diferença em 13 salários (12 meses + 13º)', brl(r.difference * 13), { type: 'info' }],
  ]);
  if (r.currentNet !== undefined) {
    h += receipt('No bolso (líquido de INSS e IR)', [
      ['Líquido atual', brl(r.currentNet), { type: 'info' }],
      ['Líquido novo', brl(r.newNet), { type: 'info' }],
      [
        'Aumento líquido por mês',
        brl(r.newNet - r.currentNet),
        { type: 'total', detail: r.currentNet > 0 ? pct(r.newNet / r.currentNet - 1, 2) : '' },
      ],
    ]);
    h += note(
      'O aumento líquido costuma ser menor que o bruto em percentual, porque a parte nova do salário cai nas faixas mais altas de INSS e IR.'
    );
  }
  return h;
}
