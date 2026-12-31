import { arred, naoNeg } from './util.js';

/** Depósito mensal do FGTS (pago pela empresa, não sai do salário). */
export function fgtsMensal(salario, t, aprendiz = false) {
  const aliquota = aprendiz ? t.fgts.aliquotaAprendiz : t.fgts.aliquota;
  return { aliquota, valor: arred(naoNeg(salario) * aliquota) };
}

/** Saque-aniversário: alíquota sobre o saldo + parcela adicional, conforme a faixa. */
export function saqueAniversario(saldo, t) {
  const s = naoNeg(saldo);
  const faixas = t.fgts.saqueAniversario;
  const f = faixas.find(x => x.ate === null || s <= x.ate) || faixas[faixas.length - 1];
  return {
    saldo: arred(s),
    aliquota: f.aliquota,
    adicional: f.adicional,
    valor: arred(Math.min(s, s * f.aliquota + f.adicional)),
  };
}

/**
 * Estimativa do saldo acumulado: depósito todo mês, depósito extra sobre 13º e 1/3 de férias a cada
 * 12 meses, e rendimento mensal equivalente à taxa anual informada (padrão: juros fixos do FGTS).
 * É estimativa: o saldo real depende dos salários de cada mês, da TR e da distribuição de lucros.
 */
export function fgtsAcumulado(e, t) {
  const salario = naoNeg(e.salario);
  const meses = Math.min(600, Math.floor(naoNeg(e.meses)));
  const saldoInicial = naoNeg(e.saldoInicial);
  const taxaAnual =
    e.taxaAnual !== undefined && e.taxaAnual !== '' && e.taxaAnual !== null ? naoNeg(e.taxaAnual) : t.fgts.jurosAnuais;
  const aliquota = e.aprendiz ? t.fgts.aliquotaAprendiz : t.fgts.aliquota;
  const taxaMensal = (1 + taxaAnual) ** (1 / 12) - 1;
  const deposito = salario * aliquota;
  const extraAnual = e.incluir13eFerias === false ? 0 : (salario + salario / t.trabalho.divisorTercoFerias) * aliquota;
  let saldo = saldoInicial;
  let depositado = 0;
  let rendimento = 0;
  const anos = [];
  for (let m = 1; m <= meses; m++) {
    const juros = saldo * taxaMensal;
    rendimento += juros;
    saldo += juros + deposito;
    depositado += deposito;
    if (m % 12 === 0) {
      saldo += extraAnual;
      depositado += extraAnual;
      anos.push({ ano: m / 12, depositado: arred(depositado), rendimento: arred(rendimento), saldo: arred(saldo) });
    }
  }
  const saldoFinal = arred(saldo);
  return {
    salario: arred(salario),
    meses,
    aliquota,
    depositoMensal: arred(deposito),
    extraAnual: arred(extraAnual),
    taxaAnual,
    saldoInicial: arred(saldoInicial),
    depositado: arred(depositado),
    rendimento: arred(rendimento),
    saldo: saldoFinal,
    multa40: arred(saldoFinal * t.fgts.multaSemJustaCausa),
    multa20: arred(saldoFinal * t.fgts.multaAcordo),
    saqueAcordo: arred(saldoFinal * t.fgts.saqueAcordo),
    saqueAniversario: saqueAniversario(saldoFinal, t),
    anos,
  };
}
