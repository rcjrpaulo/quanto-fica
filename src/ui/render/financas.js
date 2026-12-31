// Telas de resultado de juros compostos e financiamento.
import { brl, pct, plural } from '../../calc/util.js';
import { barra, erro, nota, passo, recibo, tabela, topo } from './pecas.js';

export function mostraJuros(r) {
  if (r.meses <= 0) return erro('Informe o prazo.');
  let h = topo(
    'Valor final',
    brl(r.montante),
    `em ${r.meses} ${plural(r.meses, 'mês', 'meses')}, a ${pct(r.taxaMensal, 4)} ao mês (${pct(r.taxaAnual, 2)} ao ano)`
  );
  h += barra([
    { rotulo: 'Você investiu', valor: r.investido, classe: 'liq' },
    { rotulo: 'Juros', valor: r.juros, classe: 'inss' },
  ]);
  h += recibo('Resumo', [
    ['Valor inicial', brl(r.inicial), { tipo: 'mais' }],
    ['Aportes mensais', brl(r.investido - r.inicial), { tipo: 'mais', detalhe: `${brl(r.aporte)} × ${r.meses}` }],
    ['Juros ganhos', brl(r.juros), { tipo: 'mais' }],
    ['Valor final', brl(r.montante), { tipo: 'total' }],
  ]);
  h += passo(
    'Evolução',
    '',
    tabela(
      ['Mês', 'Total investido', 'Juros acumulados', 'Saldo'],
      r.anos.map(a => [String(a.mes), brl(a.investido), brl(a.juros), brl(a.saldo)]),
      { rotulo: 'Evolução do investimento' }
    )
  );
  h += nota(
    'Conta sem imposto e sem inflação, com aporte no fim de cada mês. Em investimentos reais há Imposto de Renda sobre o rendimento na maioria dos casos, e a taxa varia.'
  );
  return h;
}

function linhasFin(s, todas) {
  const l = s.linhas;
  const escolhidas = todas || l.length <= 24 ? l : [...l.slice(0, 12), null, ...l.slice(-3)];
  return escolhidas.map(x =>
    x ? [String(x.n), brl(x.parcela), brl(x.juros), brl(x.amortizacao), brl(x.saldo)] : ['…', '…', '…', '…', '…']
  );
}

export function mostraFinanciamento(r) {
  const { price, sac } = r;
  if (price.valor <= 0) return erro('Informe o valor financiado.');
  let h = topo(
    'Price × SAC',
    `SAC paga ${brl(Math.abs(r.economiaSac))} a menos de juros`,
    `${brl(price.valor)} em ${price.meses} meses a ${pct(price.taxaMensal, 4)} ao mês`
  );
  h += tabela(
    ['', 'Price', 'SAC'],
    [
      ['Primeira parcela', brl(price.primeira), brl(sac.primeira)],
      ['Última parcela', brl(price.ultima), brl(sac.ultima)],
      ['Total de juros', brl(price.totalJuros), brl(sac.totalJuros)],
      { classe: 'total', celulas: ['Total pago', brl(price.totalPago), brl(sac.totalPago)] },
    ],
    { rotulo: 'Comparação Price e SAC' }
  );
  h += nota(
    `Na Price a parcela é sempre igual (${brl(price.primeira)}). No SAC a amortização é constante: começa ${brl(Math.abs(r.diferencaPrimeira))} mais cara e vai caindo todo mês.`
  );
  const cab = ['Nº', 'Parcela', 'Juros', 'Amortização', 'Saldo devedor'];
  h += passo('Parcelas na tabela Price', '', tabela(cab, linhasFin(price), { rotulo: 'Parcelas Price' }), false);
  h += passo('Parcelas no SAC', '', tabela(cab, linhasFin(sac), { rotulo: 'Parcelas SAC' }), false);
  h += nota(
    'Conta só com juros. Financiamentos reais também cobram seguros, tarifas e, no imobiliário, correção do saldo (TR, IPCA ou poupança). Compare sempre o CET (custo efetivo total) informado pelo banco.'
  );
  return h;
}
