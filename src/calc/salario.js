import { arred, naoNeg } from './util.js';
import { inssEmpregado } from './inss.js';
import { irrfMensal } from './irrf.js';

/** Salário líquido mensal: bruto − INSS − IRRF − pensão − outros descontos. */
export function salarioLiquido(e, t) {
  const bruto = naoNeg(e.bruto);
  const pensao = naoNeg(e.pensao);
  const outrosDescontos = naoNeg(e.outrosDescontos);
  const inss = inssEmpregado(bruto, t);
  const irrf = irrfMensal(
    { rendimento: bruto, inss: inss.valor, dependentes: e.dependentes, pensao, outrasDeducoes: e.outrasDeducoes },
    t
  );
  const totalDescontos = arred(inss.valor + irrf.valor + pensao + outrosDescontos);
  const liquido = arred(bruto - totalDescontos);
  return {
    ano: t.ano,
    bruto: arred(bruto),
    inss,
    irrf,
    pensao: arred(pensao),
    outrosDescontos: arred(outrosDescontos),
    totalDescontos,
    liquido,
    descontoImpostos: arred(inss.valor + irrf.valor),
    aliquotaEfetiva: bruto > 0 ? (inss.valor + irrf.valor) / bruto : 0,
    fgts: arred(bruto * t.fgts.aliquota),
  };
}

/** Caminho inverso: qual bruto dá o líquido desejado (busca por bisseção e ajuste de centavos). */
export function brutoParaLiquido(e, t) {
  const alvo = naoNeg(e.liquido);
  const liq = b => salarioLiquido({ ...e, bruto: b }, t).liquido;
  if (alvo <= 0) return { alvo: 0, bruto: 0, detalhe: salarioLiquido({ ...e, bruto: 0 }, t), exato: true };
  let lo = alvo;
  let hi = alvo * 2 + 1000;
  let guarda = 0;
  while (liq(hi) < alvo && guarda++ < 40) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const meio = (lo + hi) / 2;
    if (liq(meio) < alvo) lo = meio;
    else hi = meio;
  }
  let bruto = arred(hi);
  guarda = 0;
  while (bruto > 0.01 && liq(arred(bruto - 0.01)) >= alvo && guarda++ < 500) bruto = arred(bruto - 0.01);
  guarda = 0;
  while (liq(bruto) < alvo && guarda++ < 500) bruto = arred(bruto + 0.01);
  const detalhe = salarioLiquido({ ...e, bruto }, t);
  return {
    alvo: arred(alvo),
    bruto,
    detalhe,
    exato: detalhe.liquido === arred(alvo),
    diferenca: arred(detalhe.liquido - alvo),
  };
}

/**
 * Custo aproximado do empregado para a empresa, por mês, já com as provisões de 13º e férias.
 * "geral": empresa fora do Simples (INSS patronal + RAT + terceiros). "simples": sem a parte patronal,
 * que nos Anexos I, II, III e V já está embutida no DAS.
 */
export function custoEmpresa(bruto, t, regime = 'geral') {
  const b = naoNeg(bruto);
  const emp = t.empregador;
  const prov13 = b / 12;
  const provFerias = (b / 12) * (1 + 1 / t.trabalho.divisorTercoFerias);
  const baseEncargos = b + prov13 + provFerias;
  const fgts = baseEncargos * t.fgts.aliquota;
  const aliqPatronal = regime === 'geral' ? emp.inssPatronal + emp.rat + emp.terceiros : 0;
  const patronal = baseEncargos * aliqPatronal;
  const total = b + prov13 + provFerias + fgts + patronal;
  return {
    regime,
    salario: arred(b),
    provisao13: arred(prov13),
    provisaoFerias: arred(provFerias),
    fgts: arred(fgts),
    aliquotaPatronal: aliqPatronal,
    patronal: arred(patronal),
    total: arred(total),
    fator: b > 0 ? total / b : 0,
  };
}
