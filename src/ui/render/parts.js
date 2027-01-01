// HTML parts that the result screens use: header, receipt, table, step, bar and notices.
import { brl, pct } from '../../calc/util.js';
import { provisionalSections } from '../../calc/tables.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/** The site's only escaper: all text that is not ours goes through here before entering HTML. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"'`]/g, c => ESCAPES[c]);
}

// ---------- parts ----------

export function resultHeader(label, value, subtitle) {
  return `<div class="result-header"><p class="result-label">${label}</p><p class="result-value">${value}</p>${subtitle ? `<p class="result-sub">${subtitle}</p>` : ''}</div>`;
}

/** rows: [label, value, { detail, type: 'plus'|'minus'|'total'|'info' }] */
export function receipt(title, rows) {
  const body = rows
    .filter(Boolean)
    .map(([label, value, o = {}]) => {
      const sign = o.type === 'minus' ? '<span aria-hidden="true">−&nbsp;</span>' : '';
      const srText = o.type === 'minus' ? '<span class="sr-only">menos </span>' : '';
      return `<tr class="${o.type || 'info'}"><th scope="row">${label}${o.detail ? ` <small>${o.detail}</small>` : ''}</th><td>${srText}${sign}${value}</td></tr>`;
    })
    .join('');
  return `<table class="receipt">${title ? `<caption>${title}</caption>` : ''}<tbody>${body}</tbody></table>`;
}

export function table(headers, rows, o = {}) {
  const th = headers.map(c => `<th scope="col">${c}</th>`).join('');
  const tr = rows
    .map(l => {
      const cls = l.className ? ` class="${l.className}"` : '';
      const cellsHtml = (l.cells || l)
        .map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`))
        .join('');
      return `<tr${cls}>${cellsHtml}</tr>`;
    })
    .join('');
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${esc(o.label || o.caption || 'Tabela')}"><table class="data ${o.className || ''}">${o.caption ? `<caption>${o.caption}</caption>` : ''}<thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

export function step(title, value, body, open = true) {
  return `<details class="step"${open ? ' open' : ''}><summary><span class="step-title">${title}</span>${value ? `<span class="step-value">${value}</span>` : ''}</summary><div class="step-body">${body}</div></details>`;
}

/** Stacked bar: where the money goes. parts: [{ label, value, className }] */
export function stackedBar(parts) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  if (total <= 0) return '';
  const items = parts.filter(p => p.value > 0);
  let x = 0;
  const brackets = items
    .map(p => {
      const width = (p.value / total) * 100;
      const r = `<rect class="b-${p.className}" x="${x.toFixed(2)}" y="0" width="${width.toFixed(2)}" height="4"/>`;
      x += width;
      return r;
    })
    .join('');
  const caption = items
    .map(
      p => `<li><i class="b-${p.className}"></i>${p.label}: <b>${brl(p.value)}</b> (${pct(p.value / total, 1)})</li>`
    )
    .join('');
  return `<svg class="bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">${brackets}</svg><ul class="bar-legend">${caption}</ul>`;
}

export function note(html, className = '') {
  return `<p class="note ${className}">${html}</p>`;
}

export function provisionalNotice(t, sections) {
  const list = provisionalSections(t, sections);
  if (!list.length) return '';
  return `<div class="notice notice-provisional" role="note"><strong>Tabela provisória de ${t.year}.</strong> ${list.map(a => esc(a.note)).join(' ')}</div>`;
}

export function error(msg) {
  return `<div class="notice notice-error" role="alert">${esc(msg)}</div>`;
}

export const bracketText = (from, upTo) =>
  from === 0 ? `até ${brl(upTo)}` : upTo === null ? `acima de ${brl(from)}` : `de ${brl(from + 0.01)} a ${brl(upTo)}`;
