// Entrada do código do navegador: liga as calculadoras, a busca e as preferências de privacidade.
import { iniciaCalculadora } from './formulario.js';
import { iniciaPrivacidade } from './privacidade.js';

function iniciaBusca() {
  const campo = document.querySelector('[data-filtro]');
  if (!campo) return;
  const itens = Array.from(document.querySelectorAll('[data-busca]'));
  const vazio = document.getElementById('busca-vazia');
  const limpo = s =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  campo.addEventListener('input', () => {
    const termos = limpo(campo.value.slice(0, 80)).split(/\s+/).filter(Boolean);
    let visiveis = 0;
    for (const el of itens) {
      const ok = termos.every(x => limpo(el.dataset.busca).includes(x));
      el.hidden = !ok;
      if (ok) visiveis++;
    }
    for (const grupo of document.querySelectorAll('[data-grupo]'))
      grupo.hidden = !grupo.querySelector('[data-busca]:not([hidden])');
    if (vazio) vazio.hidden = visiveis > 0;
  });
}

/** Se outro site colocar esta página dentro de um quadro (iframe), sai dele ou esconde o conteúdo. */
function evitaEnquadramento() {
  if (window.top === window.self) return;
  try {
    if (window.top.location.origin === window.self.location.origin) return;
  } catch {
    /* origem diferente: segue para o bloqueio */
  }
  document.documentElement.hidden = true;
  try {
    window.top.location = window.self.location.href;
  } catch {
    /* o navegador impediu a saída: o conteúdo fica escondido */
  }
}

function inicia() {
  evitaEnquadramento();
  document.querySelectorAll('form[data-calc]').forEach(iniciaCalculadora);
  iniciaBusca();
  iniciaPrivacidade();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia);
  else inicia();
}
