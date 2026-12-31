import { arred, naoNeg } from './util.js';
import { inssEmpregado } from './inss.js';
import { irrfMensal } from './irrf.js';
import { salarioLiquido } from './salario.js';
import { decimoTerceiro } from './decimo.js';

/**
 * Recibo de férias: dias de descanso + 1/3 constitucional, abono pecuniário (dias vendidos, isento de
 * INSS e IR), adiantamento da 1ª parcela do 13º (opcional) e descontos de INSS e IRRF, calculados
 * em separado do salário.
 */
export function ferias(e, t) {
  const salario = naoNeg(e.salario);
  const media = naoNeg(e.mediaVariaveis);
  const base = salario + media;
  const tr = t.trabalho;
  let dias = e.dias === undefined || e.dias === null || e.dias === '' ? tr.diasFerias : Math.floor(naoNeg(e.dias));
  dias = Math.min(tr.diasFerias, Math.max(0, dias));
  const maxAbono = Math.floor(tr.diasFerias / tr.divisorAbonoFerias);
  const abonoDias = Math.min(maxAbono, Math.max(0, Math.floor(naoNeg(e.abonoDias))));
  if (dias + abonoDias > tr.diasFerias) dias = tr.diasFerias - abonoDias;
  const pensao = naoNeg(e.pensao);

  const valorFerias = arred((base / 30) * dias);
  const terco = arred(valorFerias / tr.divisorTercoFerias);
  const abono = arred((base / 30) * abonoDias);
  const tercoAbono = arred(abono / tr.divisorTercoFerias);
  const adiantamento13 = e.adiantar13 ? arred(salario / 2) : 0;

  const tributavel = arred(valorFerias + terco);
  const inss = inssEmpregado(tributavel, t);
  const regras = t.irrf.regras || {};
  const irrf = irrfMensal(
    {
      rendimento: tributavel,
      inss: inss.valor,
      dependentes: e.dependentes,
      pensao,
      permitirSimplificado: regras.simplificadoNasFerias !== false,
      aplicarReducao: regras.reducaoNasFerias !== false,
    },
    t
  );
  const bruto = arred(valorFerias + terco + abono + tercoAbono + adiantamento13);
  const totalDescontos = arred(inss.valor + irrf.valor + pensao);
  return {
    ano: t.ano,
    salario: arred(salario),
    media: arred(media),
    base: arred(base),
    dias,
    abonoDias,
    valorFerias,
    terco,
    abono,
    tercoAbono,
    adiantamento13,
    tributavel,
    inss,
    irrf,
    pensao: arred(pensao),
    bruto,
    totalDescontos,
    liquido: arred(bruto - totalDescontos),
  };
}

/**
 * Visão anual de um CLT que trabalha o ano inteiro: 11 meses de salário, 1 mês de férias com 1/3 e o 13º.
 * É uma simplificação (férias de 30 dias tiradas de uma vez, sem abono).
 */
export function anualClt(e, t) {
  const bruto = naoNeg(e.bruto);
  const mensal = salarioLiquido(e, t);
  const fer = ferias({ salario: bruto, dias: t.trabalho.diasFerias, dependentes: e.dependentes }, t);
  const dec = decimoTerceiro({ salario: bruto, meses: 12, dependentes: e.dependentes }, t);
  const brutoAnual = arred(bruto * 11 + fer.bruto + dec.bruto);
  const liquidoAnual = arred(mensal.liquido * 11 + fer.liquido + dec.liquido);
  const inssAnual = arred(mensal.inss.valor * 11 + fer.inss.valor + dec.inss.valor);
  const irrfAnual = arred(mensal.irrf.valor * 11 + fer.irrf.valor + dec.irrf.valor);
  const fgtsAnual = arred(brutoAnual * t.fgts.aliquota);
  return {
    mensal,
    ferias: fer,
    decimo: dec,
    brutoAnual,
    liquidoAnual,
    inssAnual,
    irrfAnual,
    fgtsAnual,
    mediaMensalLiquida: arred(liquidoAnual / 12),
    aliquotaEfetivaAnual: brutoAnual > 0 ? (inssAnual + irrfAnual) / brutoAnual : 0,
  };
}
