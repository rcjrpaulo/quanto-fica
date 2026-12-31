import { arred, naoNeg } from './util.js';

/** Converte taxa anual efetiva em mensal equivalente. */
export function taxaMensalDe(taxa, periodo) {
  const x = naoNeg(taxa);
  return periodo === 'ano' ? (1 + x) ** (1 / 12) - 1 : x;
}

/** Juros compostos com aporte no fim de cada mês. taxa em fração (0.01 = 1%). */
export function jurosCompostos(e) {
  const inicial = naoNeg(e.inicial);
  const aporte = naoNeg(e.aporte);
  const meses = Math.min(1200, Math.floor(naoNeg(e.meses)));
  const taxaMensal = taxaMensalDe(e.taxa, e.periodoTaxa);
  let saldo = inicial;
  let investido = inicial;
  const anos = [];
  for (let m = 1; m <= meses; m++) {
    saldo = saldo * (1 + taxaMensal) + aporte;
    investido += aporte;
    if (m % 12 === 0 || m === meses)
      anos.push({ mes: m, investido: arred(investido), juros: arred(saldo - investido), saldo: arred(saldo) });
  }
  return {
    inicial: arred(inicial),
    aporte: arred(aporte),
    meses,
    taxaMensal,
    taxaAnual: (1 + taxaMensal) ** 12 - 1,
    investido: arred(investido),
    montante: arred(saldo),
    juros: arred(saldo - investido),
    anos,
  };
}

/** Tabela Price: parcelas iguais. */
export function financiamentoPrice(e) {
  const valor = naoNeg(e.valor);
  const n = Math.min(600, Math.max(1, Math.floor(naoNeg(e.meses))));
  const i = taxaMensalDe(e.taxa, e.periodoTaxa);
  const parcela = i > 0 ? (valor * i) / (1 - (1 + i) ** -n) : valor / n;
  let saldo = valor;
  let totalJuros = 0;
  const linhas = [];
  for (let k = 1; k <= n; k++) {
    const juros = saldo * i;
    const amortizacao = k === n ? saldo : parcela - juros;
    saldo = Math.max(0, saldo - amortizacao);
    totalJuros += juros;
    linhas.push({
      n: k,
      parcela: arred(amortizacao + juros),
      juros: arred(juros),
      amortizacao: arred(amortizacao),
      saldo: arred(saldo),
    });
  }
  return {
    sistema: 'price',
    valor: arred(valor),
    meses: n,
    taxaMensal: i,
    primeira: linhas[0].parcela,
    ultima: linhas[n - 1].parcela,
    totalJuros: arred(totalJuros),
    totalPago: arred(valor + totalJuros),
    linhas,
  };
}

/** SAC: amortização constante, parcelas decrescentes. */
export function financiamentoSac(e) {
  const valor = naoNeg(e.valor);
  const n = Math.min(600, Math.max(1, Math.floor(naoNeg(e.meses))));
  const i = taxaMensalDe(e.taxa, e.periodoTaxa);
  const amortizacao = valor / n;
  let saldo = valor;
  let totalJuros = 0;
  const linhas = [];
  for (let k = 1; k <= n; k++) {
    const juros = saldo * i;
    saldo = Math.max(0, saldo - amortizacao);
    totalJuros += juros;
    linhas.push({
      n: k,
      parcela: arred(amortizacao + juros),
      juros: arred(juros),
      amortizacao: arred(amortizacao),
      saldo: arred(saldo),
    });
  }
  return {
    sistema: 'sac',
    valor: arred(valor),
    meses: n,
    taxaMensal: i,
    primeira: linhas[0].parcela,
    ultima: linhas[n - 1].parcela,
    totalJuros: arred(totalJuros),
    totalPago: arred(valor + totalJuros),
    linhas,
  };
}

export function comparaFinanciamento(e) {
  const price = financiamentoPrice(e);
  const sac = financiamentoSac(e);
  return {
    price,
    sac,
    economiaSac: arred(price.totalJuros - sac.totalJuros),
    diferencaPrimeira: arred(sac.primeira - price.primeira),
  };
}

/** Reajuste: novo salário a partir de um percentual (fração) — ou o percentual a partir de dois valores. */
export function reajuste(e) {
  const atual = naoNeg(e.atual);
  const temNovo = e.novo !== undefined && e.novo !== null && e.novo !== '' && naoNeg(e.novo) > 0;
  if (temNovo) {
    const novo = naoNeg(e.novo);
    return {
      modo: 'percentual',
      atual: arred(atual),
      novo: arred(novo),
      diferenca: arred(novo - atual),
      percentual: atual > 0 ? novo / atual - 1 : 0,
    };
  }
  const percentual = Number(e.percentual) || 0;
  const novo = arred(atual * (1 + percentual));
  return { modo: 'valor', atual: arred(atual), novo, diferenca: arred(novo - atual), percentual };
}
