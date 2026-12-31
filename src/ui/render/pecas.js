// Peças de HTML que as telas de resultado usam: topo, recibo, tabela, passo, barra e avisos.
import { brl, pct } from '../../calc/util.js';
import { avisosProvisorios } from '../../calc/tabelas.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/** Escapador único do site: todo texto que não é nosso passa por aqui antes de entrar em HTML. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"'`]/g, c => ESCAPES[c]);
}

// ---------- peças ----------

export function topo(rotulo, valor, sub) {
  return `<div class="res-topo"><p class="res-rotulo">${rotulo}</p><p class="res-valor">${valor}</p>${sub ? `<p class="res-sub">${sub}</p>` : ''}</div>`;
}

/** linhas: [rotulo, valor, { detalhe, tipo: 'mais'|'menos'|'total'|'info' }] */
export function recibo(titulo, linhas) {
  const corpo = linhas
    .filter(Boolean)
    .map(([rotulo, valor, o = {}]) => {
      const sinal = o.tipo === 'menos' ? '<span aria-hidden="true">−&nbsp;</span>' : '';
      const lido = o.tipo === 'menos' ? '<span class="so-leitor">menos </span>' : '';
      return `<tr class="${o.tipo || 'info'}"><th scope="row">${rotulo}${o.detalhe ? ` <small>${o.detalhe}</small>` : ''}</th><td>${lido}${sinal}${valor}</td></tr>`;
    })
    .join('');
  return `<table class="recibo">${titulo ? `<caption>${titulo}</caption>` : ''}<tbody>${corpo}</tbody></table>`;
}

export function tabela(cabecalhos, linhas, o = {}) {
  const th = cabecalhos.map(c => `<th scope="col">${c}</th>`).join('');
  const tr = linhas
    .map(l => {
      const cls = l.classe ? ` class="${l.classe}"` : '';
      const cels = (l.celulas || l).map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('');
      return `<tr${cls}>${cels}</tr>`;
    })
    .join('');
  return `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="${esc(o.rotulo || o.legenda || 'Tabela')}"><table class="dados ${o.classe || ''}">${o.legenda ? `<caption>${o.legenda}</caption>` : ''}<thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

export function passo(titulo, valor, corpo, aberto = true) {
  return `<details class="passo"${aberto ? ' open' : ''}><summary><span class="passo-titulo">${titulo}</span>${valor ? `<span class="passo-valor">${valor}</span>` : ''}</summary><div class="passo-corpo">${corpo}</div></details>`;
}

/** Barra empilhada: para onde vai o dinheiro. partes: [{ rotulo, valor, classe }] */
export function barra(partes) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor), 0);
  if (total <= 0) return '';
  const itens = partes.filter(p => p.valor > 0);
  let x = 0;
  const faixas = itens
    .map(p => {
      const largura = (p.valor / total) * 100;
      const r = `<rect class="b-${p.classe}" x="${x.toFixed(2)}" y="0" width="${largura.toFixed(2)}" height="4"/>`;
      x += largura;
      return r;
    })
    .join('');
  const legenda = itens
    .map(p => `<li><i class="b-${p.classe}"></i>${p.rotulo}: <b>${brl(p.valor)}</b> (${pct(p.valor / total, 1)})</li>`)
    .join('');
  return `<svg class="barra" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">${faixas}</svg><ul class="barra-legenda">${legenda}</ul>`;
}

export function nota(html, classe = '') {
  return `<p class="nota ${classe}">${html}</p>`;
}

export function avisoProvisorio(t, secoes) {
  const lista = avisosProvisorios(t, secoes);
  if (!lista.length) return '';
  return `<div class="aviso aviso-provisorio" role="note"><strong>Tabela provisória de ${t.ano}.</strong> ${lista.map(a => esc(a.nota)).join(' ')}</div>`;
}

export function erro(msg) {
  return `<div class="aviso aviso-erro" role="alert">${esc(msg)}</div>`;
}

export const faixaTxt = (de, ate) =>
  de === 0 ? `até ${brl(ate)}` : ate === null ? `acima de ${brl(de)}` : `de ${brl(de + 0.01)} a ${brl(ate)}`;
