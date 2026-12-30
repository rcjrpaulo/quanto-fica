// Escolha da tabela do ano. As tabelas em si ficam em data/tabelas/<ano>.json.

/** Anos disponíveis, em ordem crescente. */
export function anosDisponiveis(tabelas) {
  return Object.keys(tabelas)
    .map(Number)
    .sort((a, b) => a - b);
}

/**
 * Ano vigente para uma data "AAAA-MM-DD": o ano da data, se houver tabela; senão o mais próximo
 * (o mais recente anterior, ou o primeiro disponível).
 */
export function anoVigente(tabelas, hoje) {
  const anos = anosDisponiveis(tabelas);
  const ano = Number(String(hoje).slice(0, 4));
  if (anos.includes(ano)) return ano;
  const anteriores = anos.filter((a) => a < ano);
  return anteriores.length ? anteriores[anteriores.length - 1] : anos[0];
}

/** Devolve a tabela do ano pedido ou, se não existir, a vigente. */
export function tabelaDoAno(tabelas, ano, hoje) {
  return tabelas[String(ano)] || tabelas[String(anoVigente(tabelas, hoje))];
}

/** Seções provisórias de uma tabela entre as que a calculadora usa. */
export function avisosProvisorios(t, secoes) {
  const lista = [];
  for (const s of secoes || []) {
    const sec = t[s];
    if (sec && sec.provisorio) lista.push({ secao: s, nota: sec.notaProvisorio || '' });
  }
  return lista;
}

/**
 * Jornada, divisor e regra do DSR em vigor numa data. A tabela do ano traz o valor que vale na maior
 * parte do ano e, se houver, uma transição com data (ex.: redução da jornada no meio de dezembro).
 */
export function jornadaVigente(t, hoje) {
  const tr = t.trabalho;
  const base = { jornadaSemanal: tr.jornadaSemanal, divisorMensal: tr.divisorMensal, dsrMetodo: tr.dsrMetodo };
  const x = tr.transicao;
  if (x && hoje && String(hoje) >= x.aPartirDe) {
    return { jornadaSemanal: x.jornadaSemanal, divisorMensal: x.divisorMensal, dsrMetodo: x.dsrMetodo || tr.dsrMetodo };
  }
  return base;
}
