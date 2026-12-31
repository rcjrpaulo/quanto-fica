// Apoio das páginas fixas.
import { avalia } from '../conteudo.js';

export const dataBr = iso => iso.split('-').reverse().join('/');
export const lista = s =>
  (s || '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);

export function organizacao(site) {
  return { '@type': 'Organization', name: site.cfg.nome, url: site.abs('/'), logo: site.abs('/icon-512.png') };
}

/** Avalia as expressões {{ }} do cabeçalho e do corpo de um arquivo de conteudo/. */
export function avaliaConteudo(site, arquivo, origem) {
  const cx = site.contexto();
  const meta = {};
  for (const k of Object.keys(arquivo.meta)) meta[k] = avalia(arquivo.meta[k], cx, origem);
  return { meta, corpo: avalia(arquivo.corpo, cx, origem) };
}
