import { arred, naoNeg } from './util.js';

/**
 * INSS do empregado (também doméstico e avulso): alíquotas progressivas, cada uma aplicada só
 * sobre a fatia do salário que cai na sua faixa, limitado ao teto.
 * O total é somado antes de arredondar (igual à fórmula com "parcela a deduzir").
 */
export function inssEmpregado(base, t) {
  const b = naoNeg(base);
  const { faixas, teto } = t.inss;
  const baseCalculo = Math.min(b, teto);
  let anterior = 0;
  let total = 0;
  const linhas = [];
  for (const f of faixas) {
    if (baseCalculo > anterior) {
      const fatia = Math.min(baseCalculo, f.ate) - anterior;
      const valor = fatia * f.aliquota;
      total += valor;
      linhas.push({ de: anterior, ate: f.ate, aliquota: f.aliquota, fatia: arred(fatia), valor: arred(valor) });
    }
    anterior = f.ate;
  }
  const valor = arred(total);
  return {
    base: arred(b),
    baseCalculo: arred(baseCalculo),
    teto,
    acimaDoTeto: b > teto,
    faixas: linhas,
    valor,
    aliquotaEfetiva: b > 0 ? valor / b : 0,
  };
}

export const PLANOS_INSS = {
  empregado: 'Empregado CLT, doméstico ou avulso',
  'individual-normal': 'Contribuinte individual (autônomo) — plano normal',
  'individual-simplificado': 'Contribuinte individual — plano simplificado',
  'individual-pj': 'Autônomo que presta serviço para empresa',
  'facultativo-normal': 'Facultativo — plano normal',
  'facultativo-simplificado': 'Facultativo — plano simplificado',
  'facultativo-baixa-renda': 'Facultativo de baixa renda (CadÚnico)',
};

/**
 * INSS de contribuinte individual e facultativo.
 * Plano normal: alíquota cheia sobre um valor entre o salário mínimo e o teto (dá direito a aposentadoria
 * por tempo de contribuição e a benefício acima do mínimo). Simplificado e baixa renda: sobre o salário mínimo.
 */
export function inssContribuinte(base, plano, t) {
  const ci = t.inss.contribuinteIndividual;
  const minimo = t.salarioMinimo.mensal;
  const teto = t.inss.teto;
  const b = naoNeg(base);
  let aliquota;
  let baseCalculo;
  let observacao = '';
  switch (plano) {
    case 'individual-normal':
    case 'facultativo-normal':
      aliquota = ci.aliquotaNormal;
      baseCalculo = Math.min(Math.max(b, minimo), teto);
      if (b < minimo) observacao = 'abaixo-do-minimo';
      else if (b > teto) observacao = 'acima-do-teto';
      break;
    case 'individual-simplificado':
    case 'facultativo-simplificado':
      aliquota = ci.aliquotaSimplificada;
      baseCalculo = minimo;
      observacao = 'sobre-o-minimo';
      break;
    case 'facultativo-baixa-renda':
      aliquota = ci.aliquotaBaixaRenda;
      baseCalculo = minimo;
      observacao = 'sobre-o-minimo';
      break;
    case 'individual-pj':
      aliquota = ci.aliquotaRetidaPJ;
      baseCalculo = Math.min(b, teto);
      if (b > teto) observacao = 'acima-do-teto';
      break;
    default:
      throw new Error('Plano de INSS desconhecido: ' + plano);
  }
  const valor = arred(baseCalculo * aliquota);
  return {
    plano,
    base: arred(b),
    baseCalculo: arred(baseCalculo),
    aliquota,
    valor,
    observacao,
    codigo: (ci.codigos || {})[plano] || '',
  };
}
