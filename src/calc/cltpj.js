import { arred, naoNeg } from './util.js';
import { irrfMensal } from './irrf.js';
import { anualClt } from './ferias.js';

/** Alíquota efetiva do Simples Nacional: (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12. */
export function simplesNacional(rbt12, anexo, t) {
  const tabela = t.simples['anexo' + anexo];
  if (!tabela) throw new Error('Anexo desconhecido: ' + anexo);
  const r = naoNeg(rbt12);
  let indice = tabela.findIndex(f => r <= f.ate);
  if (indice < 0) indice = tabela.length - 1;
  const f = tabela[indice];
  const efetiva = r > 0 ? Math.max(0, (r * f.aliquota - f.deduzir) / r) : tabela[0].aliquota;
  return {
    anexo,
    rbt12: arred(r),
    faixa: indice + 1,
    aliquotaNominal: f.aliquota,
    deduzir: f.deduzir,
    aliquotaEfetiva: efetiva,
    foraDoLimite: r > t.simples.limiteAnual,
  };
}

/** Contas do lado PJ (empresa de um sócio no Simples) para um pró-labore e um anexo definidos. */
export function cenarioPj(e, t) {
  const faturamento = naoNeg(e.faturamento);
  const meses = Math.min(12, Math.max(1, Math.floor(naoNeg(e.mesesFaturados) || 12)));
  const contador = naoNeg(e.contador);
  const outros = naoNeg(e.outrosCustos);
  const proLabore = Math.max(naoNeg(e.proLabore), t.salarioMinimo.mensal);
  const rbt12 = faturamento * meses;
  const fatorR = rbt12 > 0 ? (proLabore * 12) / rbt12 : 0;
  const sn = simplesNacional(rbt12, e.anexo, t);
  const dasAnual = rbt12 * sn.aliquotaEfetiva;
  const inssProLabore = arred(Math.min(proLabore, t.inss.teto) * t.simples.inssProLabore);
  const ir = irrfMensal({ rendimento: proLabore, inss: inssProLabore, dependentes: e.dependentes }, t);
  const custosFixosAnuais = 12 * (contador + outros);
  const lucroAnual = rbt12 - dasAnual - 12 * proLabore - custosFixosAnuais;
  const lucroPorMesFaturado = lucroAnual / meses;
  const div = t.irrf.dividendos;
  const impostoDividendos = div && lucroPorMesFaturado > div.limiteMensal ? lucroAnual * div.aliquota : 0;
  const proLaboreLiquido = proLabore - inssProLabore - ir.valor;
  const liquidoAnual = 12 * proLaboreLiquido + lucroAnual - impostoDividendos;
  return {
    anexo: e.anexo,
    faturamento: arred(faturamento),
    mesesFaturados: meses,
    rbt12: arred(rbt12),
    fatorR,
    simples: sn,
    dasMensal: arred(faturamento * sn.aliquotaEfetiva),
    dasAnual: arred(dasAnual),
    proLabore: arred(proLabore),
    inssProLabore,
    irrfProLabore: ir.valor,
    proLaboreLiquido: arred(proLaboreLiquido),
    contador: arred(contador),
    outrosCustos: arred(outros),
    custosFixosAnuais: arred(custosFixosAnuais),
    lucroAnual: arred(lucroAnual),
    lucroMensal: arred(lucroAnual / 12),
    impostoDividendos: arred(impostoDividendos),
    liquidoAnual: arred(liquidoAnual),
    liquidoMensal: arred(liquidoAnual / 12),
    impostosAnuais: arred(dasAnual + 12 * (inssProLabore + ir.valor) + impostoDividendos),
  };
}

/**
 * Lado PJ com a escolha do anexo.
 * atividade "fator-r": serviços sujeitos ao fator R (folha ÷ receita ≥ limite -> Anexo III; senão Anexo V).
 * atividade "anexo-iii": serviços sempre no Anexo III.
 * Pró-labore vazio = automático: testa "pró-labore mínimo" e "pró-labore que atinge o fator R" e fica com o melhor.
 */
export function ladoPj(e, t) {
  const minimo = t.salarioMinimo.mensal;
  const informado = naoNeg(e.proLabore) > 0;
  const faturamento = naoNeg(e.faturamento);
  const meses = Math.min(12, Math.max(1, Math.floor(naoNeg(e.mesesFaturados) || 12)));
  const rbt12 = faturamento * meses;
  const alternativas = [];
  if (e.atividade === 'anexo-iii') {
    alternativas.push({
      estrategia: 'anexo-iii',
      ...cenarioPj({ ...e, anexo: 'III', proLabore: informado ? e.proLabore : minimo }, t),
    });
  } else if (informado) {
    const pl = Math.max(naoNeg(e.proLabore), minimo);
    const fr = rbt12 > 0 ? (pl * 12) / rbt12 : 0;
    alternativas.push({
      estrategia: 'informado',
      ...cenarioPj({ ...e, anexo: fr >= t.simples.fatorR ? 'III' : 'V', proLabore: pl }, t),
    });
  } else {
    const plFatorR = Math.max(minimo, Math.ceil(((rbt12 * t.simples.fatorR) / 12) * 100 - 1e-6) / 100);
    alternativas.push({ estrategia: 'fator-r', ...cenarioPj({ ...e, anexo: 'III', proLabore: plFatorR }, t) });
    if (plFatorR > minimo)
      alternativas.push({ estrategia: 'pro-labore-minimo', ...cenarioPj({ ...e, anexo: 'V', proLabore: minimo }, t) });
  }
  const melhor = alternativas.reduce((a, b) => (b.liquidoAnual > a.liquidoAnual ? b : a));
  return { melhor, alternativas, proLaboreAutomatico: !informado };
}

/** Lado CLT: líquido do ano + FGTS depositado + benefícios pagos pela empresa. */
export function ladoClt(e, t) {
  const anual = anualClt({ bruto: e.salario, dependentes: e.dependentes }, t);
  const beneficiosAnuais = arred(naoNeg(e.beneficios) * 12);
  const pacoteAnual = arred(anual.liquidoAnual + anual.fgtsAnual + beneficiosAnuais);
  return {
    salario: arred(naoNeg(e.salario)),
    liquidoMensal: anual.mensal.liquido,
    liquidoAnual: anual.liquidoAnual,
    decimoLiquido: anual.decimo.liquido,
    feriasLiquidas: anual.ferias.liquido,
    fgtsAnual: anual.fgtsAnual,
    beneficiosAnuais,
    pacoteAnual,
    pacoteMensal: arred(pacoteAnual / 12),
    impostosAnuais: arred(anual.inssAnual + anual.irrfAnual),
  };
}

/** Comparação CLT x PJ e o faturamento PJ que empata com o pacote CLT. */
export function cltPj(e, t) {
  const clt = ladoClt({ salario: e.salario, beneficios: e.beneficios, dependentes: e.dependentes }, t);
  const paramsPj = {
    faturamento: e.faturamento,
    mesesFaturados: e.mesesFaturados,
    atividade: e.atividade,
    proLabore: e.proLabore,
    contador: e.contador,
    outrosCustos: e.outrosCustos,
    dependentes: e.dependentes,
  };
  const pj = ladoPj(paramsPj, t);
  // faturamento que empata (bisseção) — só com pró-labore automático faz sentido variar o faturamento
  let lo = 0;
  let hi = Math.max(1000, clt.pacoteMensal * 4);
  const liq = f => ladoPj({ ...paramsPj, faturamento: f }, t).melhor.liquidoAnual;
  let guarda = 0;
  while (liq(hi) < clt.pacoteAnual && guarda++ < 30) hi *= 2;
  for (let i = 0; i < 50; i++) {
    const meio = (lo + hi) / 2;
    if (liq(meio) < clt.pacoteAnual) lo = meio;
    else hi = meio;
  }
  const diferencaAnual = arred(pj.melhor.liquidoAnual - clt.pacoteAnual);
  return {
    ano: t.ano,
    clt,
    pj,
    diferencaAnual,
    diferencaMensal: arred(diferencaAnual / 12),
    vencedor: diferencaAnual > 0 ? 'pj' : diferencaAnual < 0 ? 'clt' : 'empate',
    faturamentoEquivalente: arred(Math.ceil(hi)),
    razaoEquivalente: naoNeg(e.salario) > 0 ? hi / naoNeg(e.salario) : 0,
  };
}
