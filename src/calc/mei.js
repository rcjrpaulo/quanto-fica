import { arred, naoNeg } from './util.js';

export const ATIVIDADES_MEI = {
  comercio: 'Comércio ou indústria',
  servicos: 'Prestação de serviços',
  ambos: 'Comércio e serviços',
};

/** Valor mensal do DAS do MEI: INSS (percentual do salário mínimo) + ICMS e/ou ISS em valor fixo. */
export function dasMei(e, t) {
  const m = t.mei;
  const atividade = ATIVIDADES_MEI[e.atividade] ? e.atividade : 'servicos';
  const caminhoneiro = !!e.caminhoneiro;
  const aliquota = caminhoneiro ? m.aliquotaInssCaminhoneiro : m.aliquotaInss;
  const inss = arred(t.salarioMinimo.mensal * aliquota);
  const icms = atividade === 'comercio' || atividade === 'ambos' ? m.icms : 0;
  const iss = atividade === 'servicos' || atividade === 'ambos' ? m.iss : 0;
  const total = arred(inss + icms + iss);
  // parcela nova da reforma tributária (CBS + IBS), se a tabela do ano trouxer, a partir de um mês
  const novo = m.cbsIbs || null;
  const cbsIbs = novo ? novo.valor : 0;
  const mesInicio = novo ? novo.aPartirDoMes : 0;
  const totalComCbsIbs = arred(total + cbsIbs);
  const mesesComNovo = novo ? 13 - mesInicio : 0;
  const anual = arred(total * (12 - mesesComNovo) + totalComCbsIbs * mesesComNovo);
  return {
    ano: t.ano,
    atividade,
    caminhoneiro,
    aliquotaInss: aliquota,
    inss,
    icms,
    iss,
    total,
    cbsIbs,
    mesInicioCbsIbs: mesInicio,
    totalComCbsIbs,
    anual,
  };
}

/**
 * Limite de faturamento do MEI no ano. No ano de abertura o limite é proporcional:
 * limite mensal × meses do mês de abertura até dezembro.
 */
export function limiteMei(e, t) {
  const m = t.mei;
  const caminhoneiro = !!e.caminhoneiro;
  const limiteAnual = caminhoneiro ? m.limiteAnualCaminhoneiro : m.limiteAnual;
  const mesAbertura = Math.floor(naoNeg(e.mesAbertura));
  const meses = mesAbertura >= 1 && mesAbertura <= 12 ? 13 - mesAbertura : 12;
  const limiteMensal = caminhoneiro ? m.limiteMensalCaminhoneiro : m.limiteMensal;
  const limite = meses === 12 ? limiteAnual : arred(limiteMensal * meses);
  const limiteTolerancia = arred(limite * (1 + m.tolerancia));
  const faturado = naoNeg(e.faturado);
  let situacao = 'dentro';
  if (faturado > limiteTolerancia) situacao = 'acima-da-tolerancia';
  else if (faturado > limite) situacao = 'na-tolerancia';
  return {
    caminhoneiro,
    limiteAnual,
    limiteMensal,
    meses,
    limite,
    limiteTolerancia,
    faturado: arred(faturado),
    restante: arred(Math.max(0, limite - faturado)),
    excesso: arred(Math.max(0, faturado - limite)),
    usado: limite > 0 ? faturado / limite : 0,
    mediaMensalDisponivel: arred(limite / meses),
    situacao,
  };
}
