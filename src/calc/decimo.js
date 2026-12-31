import { arred, naoNeg } from './util.js';
import { inssEmpregado } from './inss.js';
import { irrfMensal } from './irrf.js';

/**
 * 13º salário. A 1ª parcela (até 30/11) é metade do valor, sem descontos.
 * A 2ª (até 20/12) é o valor cheio menos INSS, IRRF e a 1ª parcela.
 * INSS e IRRF do 13º são calculados separados do salário do mês.
 */
export function decimoTerceiro(e, t) {
  const salario = naoNeg(e.salario);
  const media = naoNeg(e.mediaVariaveis);
  const meses = Math.min(
    12,
    Math.max(0, Math.floor(e.meses === undefined || e.meses === null || e.meses === '' ? 12 : naoNeg(e.meses)))
  );
  const pensao = naoNeg(e.pensao);
  const base = salario + media;
  const bruto = arred((base * meses) / 12);
  const primeira = arred(bruto / 2);
  const inss = inssEmpregado(bruto, t);
  const regras = t.irrf.regras || {};
  const irrf = irrfMensal(
    {
      rendimento: bruto,
      inss: inss.valor,
      dependentes: e.dependentes,
      pensao,
      permitirSimplificado: regras.simplificadoNo13 !== false,
      aplicarReducao: regras.reducaoNo13 !== false,
    },
    t
  );
  const segunda = arred(bruto - primeira - inss.valor - irrf.valor - pensao);
  const liquido = arred(primeira + segunda);
  return {
    ano: t.ano,
    salario: arred(salario),
    media: arred(media),
    base: arred(base),
    meses,
    bruto,
    primeira,
    inss,
    irrf,
    pensao: arred(pensao),
    segunda,
    liquido,
    totalDescontos: arred(inss.valor + irrf.valor + pensao),
  };
}
