import { arred, naoNeg } from './util.js';

/** Valor da parcela do seguro-desemprego pela tabela do ano, a partir da média salarial. */
export function parcelaSeguro(media, t) {
  const sd = t.seguroDesemprego;
  const m = naoNeg(media);
  let valor;
  let faixa;
  const [f1, f2] = sd.faixas;
  if (m <= f1.ate) {
    valor = m * f1.fator;
    faixa = 1;
  } else if (m <= f2.ate) {
    valor = (m - f1.ate) * f2.fator + f2.soma;
    faixa = 2;
  } else {
    valor = sd.maximo;
    faixa = 3;
  }
  let piso = false;
  if (valor < sd.minimo) {
    valor = sd.minimo;
    piso = true;
  }
  valor = Math.min(valor, sd.maximo);
  const calculado = arred(valor);
  // a lei manda arredondar para a unidade inteira imediatamente superior quando há centavos
  const pago = sd.arredondaParaCima ? Math.ceil(calculado - 1e-9) : calculado;
  return { media: arred(m), faixa, calculado, valor: pago, piso, teto: faixa === 3 };
}

/** Número de parcelas conforme a solicitação (1ª, 2ª, 3ª ou mais) e os meses trabalhados. */
export function parcelasSeguro(meses, solicitacao, t) {
  const regras = t.seguroDesemprego.parcelas[String(Math.min(3, Math.max(1, Math.floor(naoNeg(solicitacao)) || 1)))];
  const m = Math.floor(naoNeg(meses));
  let parcelas = 0;
  for (const r of regras) if (m >= r.minMeses) parcelas = r.parcelas;
  return { parcelas, carencia: regras[0].minMeses, temDireito: parcelas > 0 };
}

/**
 * Seguro-desemprego do trabalhador formal dispensado sem justa causa.
 * salarios: últimos salários antes da dispensa (até 3); usa a média dos informados.
 */
export function seguroDesemprego(e, t) {
  const salarios = (e.salarios || []).map(naoNeg).filter((v) => v > 0);
  const media = salarios.length ? salarios.reduce((s, v) => s + v, 0) / salarios.length : 0;
  const solicitacao = Math.min(3, Math.max(1, Math.floor(naoNeg(e.solicitacao)) || 1));
  const p = parcelasSeguro(e.meses, solicitacao, t);
  const parcela = parcelaSeguro(media, t);
  return {
    ano: t.ano,
    salarios,
    media: arred(media),
    solicitacao,
    meses: Math.floor(naoNeg(e.meses)),
    ...p,
    parcela,
    valor: parcela.valor,
    total: arred(parcela.valor * p.parcelas),
  };
}
