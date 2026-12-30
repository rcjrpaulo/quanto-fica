// Funções básicas de arredondamento e formatação, usadas no build, nos testes e no navegador.

/** Arredonda "meio para cima" em N casas, sem os erros do ponto flutuante (ex.: 121,575 -> 121,58). */
export function arred(x, casas = 2) {
  if (!Number.isFinite(x)) return 0;
  const f = 10 ** casas;
  const sinal = x < 0 ? -1 : 1;
  const r = Math.round(Number((Math.abs(x) * f).toFixed(6))) / f;
  return r === 0 ? 0 : sinal * r;
}

/** Trunca em N casas (usado onde a regra oficial despreza frações). */
export function trunca(x, casas = 2) {
  const f = 10 ** casas;
  return Math.floor(Number((x * f).toFixed(6))) / f;
}

function milhar(inteiro) {
  return String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1234.5 -> "1.234,50" */
export function num(x, casas = 2) {
  const v = arred(Number(x) || 0, casas);
  const [i, d] = Math.abs(v).toFixed(casas).split('.');
  return (v < 0 ? '-' : '') + milhar(i) + (d ? ',' + d : '');
}

/** 1234.5 -> "R$ 1.234,50" (com espaço que não quebra linha) */
export function brl(x) {
  const v = arred(Number(x) || 0);
  return (v < 0 ? '-' : '') + 'R$\u00a0' + num(Math.abs(v));
}

/** Valor em reais sem centavos quando for redondo: 5000 -> "R$ 5.000"; 1621.5 -> "R$ 1.621,50" */
export function brlCurto(x) {
  const v = arred(Number(x) || 0);
  return Number.isInteger(v) ? 'R$\u00a0' + milhar(Math.abs(v)) : brl(v);
}

/** 0.075 -> "7,5%"; com casas fixas se informado */
export function pct(x, casas) {
  const v = (Number(x) || 0) * 100;
  if (casas !== undefined) return num(v, casas) + '%';
  let s = arred(v, 4).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  return s.replace('.', ',') + '%';
}

/**
 * Lê um número digitado no padrão brasileiro: "5.000,50", "5000,5", "R$ 5.000", "5000.50".
 * Ponto seguido de exatamente 3 dígitos (sem vírgula) é tratado como milhar.
 */
export function parseNumero(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : NaN;
  let s = String(texto ?? '').trim().replace(/[R$\s\u00a0%]/g, '');
  if (!s) return NaN;
  const negativo = s.startsWith('-');
  s = s.replace(/^[-+]/, '');
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
  const v = Number(s);
  return negativo ? -v : v;
}

/** Garante número >= 0 (campos vazios ou inválidos viram 0). */
export function naoNeg(x) {
  const v = Number(x);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function plural(n, um, varios) {
  return n === 1 ? um : varios;
}
