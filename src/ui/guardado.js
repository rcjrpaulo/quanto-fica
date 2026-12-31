// Acesso ao localStorage, que pode não existir (modo privado, cota cheia): nada daqui lança erro.

/** Todas as chaves do site começam assim: no github.io a origem é dividida com outros projetos. */
export const PREFIXO = 'qf:';

export function guarda(chave, valor) {
  try {
    localStorage.setItem(chave, valor);
    return true;
  } catch {
    return false; // armazenamento indisponível (modo privado, cota): segue sem guardar
  }
}

export function busca(chave) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}
