// Datas sempre em UTC para não depender do fuso de quem roda.

/** "2026-03-10" -> Date (UTC). Devolve null se inválida. */
export function lerData(texto) {
  if (texto instanceof Date) return texto;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texto ?? '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}

export function iso(d) {
  return d.toISOString().slice(0, 10);
}

export function formataData(d) {
  const x = lerData(d);
  if (!x) return '';
  const [a, m, dia] = iso(x).split('-');
  return `${dia}/${m}/${a}`;
}

export function diasNoMes(ano, mes /* 0-11 */) {
  return new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
}

export function somaDias(d, n) {
  return new Date(d.getTime() + n * 86400000);
}

/** Soma meses mantendo o dia (ou o último dia do mês, se o dia não existir). */
export function somaMeses(d, n) {
  const ano = d.getUTCFullYear();
  const mes = d.getUTCMonth() + n;
  const alvoAno = ano + Math.floor(mes / 12);
  const alvoMes = ((mes % 12) + 12) % 12;
  const dia = Math.min(d.getUTCDate(), diasNoMes(alvoAno, alvoMes));
  return new Date(Date.UTC(alvoAno, alvoMes, dia));
}

/** Dias corridos entre duas datas (b - a). */
export function diffDias(a, b) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/** Anos completos entre a e b (aniversário conta no próprio dia). */
export function anosCompletos(a, b) {
  let anos = b.getUTCFullYear() - a.getUTCFullYear();
  if (somaMeses(a, anos * 12) > b) anos--;
  return Math.max(0, anos);
}

/** Meses completos entre a e b. */
export function mesesCompletos(a, b) {
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (somaMeses(a, m) > b) m--;
  return Math.max(0, m);
}

export function ultimoDiaDoMes(d) {
  return d.getUTCDate() === diasNoMes(d.getUTCFullYear(), d.getUTCMonth());
}

/** Data de hoje no fuso de Brasília, como "AAAA-MM-DD". Aceita data forçada (testes/build). */
export function hojeBrasil(forcada) {
  if (forcada) return forcada;
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return p;
}
