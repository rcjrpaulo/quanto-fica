import { arred, naoNeg } from './util.js';

/** Aplica a tabela progressiva mensal sobre uma base de cálculo. */
export function impostoPelaTabela(base, t) {
  const b = naoNeg(base);
  const faixas = t.irrf.faixas;
  let indice = faixas.findIndex(f => f.ate === null || b <= f.ate);
  if (indice < 0) indice = faixas.length - 1;
  const f = faixas[indice];
  const valor = Math.max(0, arred(b * f.aliquota - f.deduzir));
  // detalhamento por faixa (didático): quanto do imposto vem de cada fatia da base
  let anterior = 0;
  const fatias = [];
  for (const fx of faixas) {
    const limite = fx.ate === null ? Infinity : fx.ate;
    if (b > anterior) {
      const fatia = Math.min(b, limite) - anterior;
      fatias.push({
        de: anterior,
        ate: fx.ate,
        aliquota: fx.aliquota,
        fatia: arred(fatia),
        valor: arred(fatia * fx.aliquota),
      });
    }
    anterior = limite;
  }
  return { base: arred(b), faixa: indice + 1, aliquota: f.aliquota, deduzir: f.deduzir, valor, fatias };
}

/**
 * Redução do imposto mensal criada pela Lei 15.270/2025 (vale desde janeiro de 2026).
 * Olha para o rendimento tributável do mês (bruto, antes das deduções):
 *  - até o limite de isenção: redução de até o valor máximo, zerando o imposto;
 *  - entre o limite de isenção e o limite parcial: redução = constante − coeficiente × rendimento;
 *  - acima: sem redução.
 * A redução nunca passa do imposto calculado.
 */
export function reducaoMensal(rendimento, imposto, t) {
  const r = t.irrf.reducao;
  if (!r) return { valor: 0, tipo: 'nenhuma', teorica: 0 };
  const rend = naoNeg(rendimento);
  let teorica = 0;
  let tipo = 'nenhuma';
  if (rend <= r.limiteIsencao) {
    teorica = r.reducaoMaxima;
    tipo = 'total';
  } else if (rend <= r.limiteParcial) {
    teorica = Math.max(0, arred(r.constante - r.coeficiente * rend));
    tipo = 'parcial';
  }
  const valor = Math.min(naoNeg(imposto), teorica);
  return { valor: arred(valor), tipo, teorica: arred(teorica) };
}

/**
 * IRRF mensal sobre rendimentos do trabalho.
 * Compara as deduções legais (INSS, dependentes, pensão, outras) com o desconto simplificado e usa
 * o que der menos imposto. Depois aplica a redução da Lei 15.270/2025.
 */
export function irrfMensal(entrada, t) {
  const rendimento = naoNeg(entrada.rendimento);
  const inss = naoNeg(entrada.inss);
  const dependentes = Math.floor(naoNeg(entrada.dependentes));
  const pensao = naoNeg(entrada.pensao);
  const outras = naoNeg(entrada.outrasDeducoes);
  const usarSimplificado = entrada.permitirSimplificado !== false;
  const usarReducao = entrada.aplicarReducao !== false;

  const valorDependentes = arred(dependentes * t.irrf.deducaoDependente);
  const deducoesLegais = arred(inss + valorDependentes + pensao + outras);
  const legal = impostoPelaTabela(rendimento - deducoesLegais, t);
  const simplificado = impostoPelaTabela(rendimento - t.irrf.descontoSimplificado, t);

  const metodo = usarSimplificado && simplificado.valor < legal.valor ? 'simplificado' : 'legal';
  const escolhido = metodo === 'simplificado' ? simplificado : legal;
  const reducao = usarReducao
    ? reducaoMensal(rendimento, escolhido.valor, t)
    : { valor: 0, tipo: 'nenhuma', teorica: 0 };
  const valor = Math.max(0, arred(escolhido.valor - reducao.valor));

  return {
    rendimento: arred(rendimento),
    deducoes: {
      inss: arred(inss),
      dependentes,
      valorDependentes,
      pensao: arred(pensao),
      outras: arred(outras),
      total: deducoesLegais,
    },
    descontoSimplificado: t.irrf.descontoSimplificado,
    legal,
    simplificado,
    metodo,
    base: escolhido.base,
    faixa: escolhido.faixa,
    aliquota: escolhido.aliquota,
    deduzir: escolhido.deduzir,
    fatias: escolhido.fatias,
    impostoAntesDaReducao: escolhido.valor,
    reducao,
    valor,
    isento: valor === 0,
    aliquotaEfetiva: rendimento > 0 ? valor / rendimento : 0,
  };
}
