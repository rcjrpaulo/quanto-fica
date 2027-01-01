// Result screens for compound interest and loans.
import { brl, pct, plural } from '../../calc/util.js';
import { stackedBar, error, note, step, receipt, table, resultHeader } from './parts.js';

export function renderInterest(r) {
  if (r.months <= 0) return error('Informe o prazo.');
  let h = resultHeader(
    'Valor final',
    brl(r.finalAmount),
    `em ${r.months} ${plural(r.months, 'mês', 'meses')}, a ${pct(r.monthlyRate, 4)} ao mês (${pct(r.annualRate, 2)} ao ano)`
  );
  h += stackedBar([
    { label: 'Você investiu', value: r.invested, className: 'net' },
    { label: 'Juros', value: r.interest, className: 'inss' },
  ]);
  h += receipt('Resumo', [
    ['Valor inicial', brl(r.initial), { type: 'plus' }],
    ['Aportes mensais', brl(r.invested - r.initial), { type: 'plus', detail: `${brl(r.contribution)} × ${r.months}` }],
    ['Juros ganhos', brl(r.interest), { type: 'plus' }],
    ['Valor final', brl(r.finalAmount), { type: 'total' }],
  ]);
  h += step(
    'Evolução',
    '',
    table(
      ['Mês', 'Total investido', 'Juros acumulados', 'Saldo'],
      r.years.map(a => [String(a.month), brl(a.invested), brl(a.interest), brl(a.balance)]),
      { label: 'Evolução do investimento' }
    )
  );
  h += note(
    'Conta sem imposto e sem inflação, com aporte no fim de cada mês. Em investimentos reais há Imposto de Renda sobre o rendimento na maioria dos casos, e a taxa varia.'
  );
  return h;
}

function loanRows(s, showAll) {
  const l = s.rows;
  const chosen = showAll || l.length <= 24 ? l : [...l.slice(0, 12), null, ...l.slice(-3)];
  return chosen.map(x =>
    x ? [String(x.n), brl(x.installment), brl(x.interest), brl(x.principal), brl(x.balance)] : ['…', '…', '…', '…', '…']
  );
}

export function renderLoan(r) {
  const { price, sac } = r;
  if (price.value <= 0) return error('Informe o valor financiado.');
  let h = resultHeader(
    'Price × SAC',
    `SAC paga ${brl(Math.abs(r.sacSavings))} a menos de juros`,
    `${brl(price.value)} em ${price.months} meses a ${pct(price.monthlyRate, 4)} ao mês`
  );
  h += table(
    ['', 'Price', 'SAC'],
    [
      ['Primeira parcela', brl(price.firstInstallment), brl(sac.firstInstallment)],
      ['Última parcela', brl(price.lastInstallment), brl(sac.lastInstallment)],
      ['Total de juros', brl(price.totalInterest), brl(sac.totalInterest)],
      { className: 'total', cells: ['Total pago', brl(price.totalPaid), brl(sac.totalPaid)] },
    ],
    { label: 'Comparação Price e SAC' }
  );
  h += note(
    `Na Price a parcela é sempre igual (${brl(price.firstInstallment)}). No SAC a amortização é constante: começa ${brl(Math.abs(r.firstInstallmentDifference))} mais cara e vai caindo todo mês.`
  );
  const header = ['Nº', 'Parcela', 'Juros', 'Amortização', 'Saldo devedor'];
  h += step('Parcelas na tabela Price', '', table(header, loanRows(price), { label: 'Parcelas Price' }), false);
  h += step('Parcelas no SAC', '', table(header, loanRows(sac), { label: 'Parcelas SAC' }), false);
  h += note(
    'Conta só com juros. Financiamentos reais também cobram seguros, tarifas e, no imobiliário, correção do saldo (TR, IPCA ou poupança). Compare sempre o CET (custo efetivo total) informado pelo banco.'
  );
  return h;
}
