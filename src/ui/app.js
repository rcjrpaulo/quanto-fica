// Código do navegador: liga os formulários às calculadoras, guarda o que a pessoa digitou
// (só no próprio aparelho, em localStorage) e cuida do aviso de cookies quando há anúncios/estatísticas.
import { num, parseNumero } from '../calc/util.js';
import { hojeBrasil } from '../calc/datas.js';
import { anoVigente } from '../calc/tabelas.js';
import { CALCULADORAS, padraoDe, visivel, resultadoHtml } from './calculadoras.js';
import { erro } from './render.js';

/* global TABELAS */

function iniciaCalculadora(form) {
  const slug = form.dataset.calc;
  const def = CALCULADORAS[slug];
  if (!def) return;
  const base = document.documentElement.dataset.base || '';
  const saida = document.getElementById('resultado');
  const hoje = hojeBrasil();
  const anoPadrao = anoVigente(TABELAS, hoje);
  const selAno = form.elements.ano;
  const chave = 'qf:' + slug;
  const q = new URLSearchParams(location.search);
  let salvo = {};
  try {
    salvo = JSON.parse(localStorage.getItem(chave) || '{}') || {};
  } catch (e) {
    salvo = {};
  }
  const ctrl = (nome) => form.elements[nome];
  const ctxPadrao = { t: TABELAS[anoPadrao], hoje, base, tabelas: TABELAS };

  if (selAno) selAno.value = TABELAS[q.get('ano')] ? q.get('ano') : String(anoPadrao);
  for (const c of def.campos) {
    const el = ctrl(c.nome);
    if (!el) continue;
    let val;
    if (q.has(c.nome)) val = q.get(c.nome);
    else if (salvo[c.nome] !== undefined) val = salvo[c.nome];
    else if (typeof c.padrao === 'function') val = padraoDe(c, ctxPadrao);
    if (val === undefined || val === null) continue;
    if (c.tipo === 'checkbox') el.checked = val === true || val === '1' || val === 'true' || val === 'on';
    else el.value = String(val);
  }

  const cru = () => {
    const o = {};
    for (const c of def.campos) {
      const el = ctrl(c.nome);
      if (el) o[c.nome] = c.tipo === 'checkbox' ? el.checked : el.value;
    }
    return o;
  };

  const ajustaVisibilidade = () => {
    const v = cru();
    for (const c of def.campos) {
      const caixa = form.querySelector('[data-campo="' + c.nome + '"]');
      if (caixa && c.mostrarSe) caixa.hidden = !visivel(c.mostrarSe, v);
      if (c.tipo === 'select' && c.opcoes.some((o) => o.se)) {
        const el = ctrl(c.nome);
        let primeiraValida = null;
        for (const op of el.options) {
          const d = c.opcoes.find((o) => o.valor === op.value);
          const ok = visivel(d && d.se, v);
          op.hidden = !ok;
          op.disabled = !ok;
          if (ok && primeiraValida === null) primeiraValida = op.value;
        }
        if (el.selectedOptions[0] && el.selectedOptions[0].disabled && primeiraValida !== null) el.value = primeiraValida;
      }
    }
  };

  const calcula = () => {
    ajustaVisibilidade();
    const ano = selAno ? selAno.value : String(anoPadrao);
    const t = TABELAS[ano] || TABELAS[anoPadrao];
    try {
      saida.innerHTML = resultadoHtml(slug, cru(), t, { t, hoje, base, tabelas: TABELAS });
    } catch (e) {
      saida.innerHTML = erro('Não foi possível calcular com esses valores. Confira os campos.');
    }
    saida.dataset.pronto = '1';
    saida.dataset.ano = ano;
  };

  let espera;
  form.addEventListener('input', (ev) => {
    const alvo = ev.target;
    if (alvo && alvo.name && alvo.name !== 'ano') {
      salvo[alvo.name] = alvo.type === 'checkbox' ? alvo.checked : alvo.value;
      try {
        localStorage.setItem(chave, JSON.stringify(salvo));
      } catch (e) {
        /* armazenamento indisponível: segue sem guardar */
      }
    }
    clearTimeout(espera);
    espera = setTimeout(calcula, 120);
  });
  form.addEventListener('change', calcula);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    clearTimeout(espera);
    calcula();
    if (window.matchMedia('(max-width: 859px)').matches) saida.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // formata campos de dinheiro ao sair deles
  form.addEventListener('focusout', (ev) => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.tipo === 'dinheiro' && el.value.trim()) {
      const n = parseNumero(el.value);
      if (!Number.isNaN(n)) el.value = num(n);
    }
  });

  const copiar = document.getElementById('copiar-link');
  if (copiar) {
    copiar.addEventListener('click', () => {
      const p = new URLSearchParams();
      const v = cru();
      for (const c of def.campos) {
        const x = v[c.nome];
        if (x === '' || x === false || x === undefined) continue;
        p.set(c.nome, x === true ? '1' : x);
      }
      if (selAno) p.set('ano', selAno.value);
      const link = location.origin + location.pathname + '?' + p.toString();
      const fim = (ok) => {
        copiar.textContent = ok ? 'Link copiado ✓' : 'Copie: ' + link;
        setTimeout(() => (copiar.textContent = 'Copiar link deste cálculo'), 4000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(() => fim(true), () => fim(false));
      else fim(false);
    });
  }
  const limpar = document.getElementById('limpar');
  if (limpar) {
    limpar.addEventListener('click', () => {
      try {
        localStorage.removeItem(chave);
      } catch (e) {
        /* nada a limpar */
      }
      location.href = location.pathname;
    });
  }
  calcula();
}

function iniciaBusca() {
  const campo = document.querySelector('[data-filtro]');
  if (!campo) return;
  const itens = Array.from(document.querySelectorAll('[data-busca]'));
  const vazio = document.getElementById('busca-vazia');
  const limpo = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  campo.addEventListener('input', () => {
    const termos = limpo(campo.value).split(/\s+/).filter(Boolean);
    let visiveis = 0;
    for (const el of itens) {
      const ok = termos.every((x) => limpo(el.dataset.busca).includes(x));
      el.hidden = !ok;
      if (ok) visiveis++;
    }
    for (const grupo of document.querySelectorAll('[data-grupo]')) grupo.hidden = !grupo.querySelector('[data-busca]:not([hidden])');
    if (vazio) vazio.hidden = visiveis > 0;
  });
}

// ----- consentimento, anúncios e estatísticas (só existem se configurados em site.config.json) -----

function carregaScript(src, attrs) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  for (const k in attrs || {}) s.setAttribute(k, attrs[k]);
  document.head.appendChild(s);
}

function ligaServicos(consentiu) {
  const d = document.documentElement.dataset;
  if (d.ga && consentiu) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', d.ga, { anonymize_ip: true });
    carregaScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(d.ga));
  }
  if (d.ads) {
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consentiu ? 0 : 1;
    carregaScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(d.ads), { crossorigin: 'anonymous' });
    document.querySelectorAll('ins.adsbygoogle').forEach(() => {
      try {
        window.adsbygoogle.push({});
      } catch (e) {
        /* bloqueador de anúncios */
      }
    });
  }
}

function iniciaConsentimento() {
  const d = document.documentElement.dataset;
  if (!d.ads && !d.ga) return;
  const faixa = document.getElementById('consentimento');
  let escolha = null;
  try {
    escolha = localStorage.getItem('qf:consentimento');
  } catch (e) {
    escolha = null;
  }
  if (escolha === 'sim' || escolha === 'nao') {
    ligaServicos(escolha === 'sim');
    return;
  }
  if (!faixa) return;
  faixa.hidden = false;
  faixa.addEventListener('click', (ev) => {
    const r = ev.target && ev.target.dataset ? ev.target.dataset.consentir : undefined;
    if (r !== 'sim' && r !== 'nao') return;
    try {
      localStorage.setItem('qf:consentimento', r);
    } catch (e) {
      /* segue só nesta visita */
    }
    faixa.hidden = true;
    ligaServicos(r === 'sim');
  });
}

function iniciaRevisaoConsentimento() {
  const b = document.getElementById('rever-consentimento');
  if (!b) return;
  b.addEventListener('click', () => {
    try {
      localStorage.removeItem('qf:consentimento');
    } catch (e) {
      /* nada */
    }
    location.reload();
  });
}

function inicia() {
  document.querySelectorAll('form[data-calc]').forEach(iniciaCalculadora);
  iniciaBusca();
  iniciaConsentimento();
  iniciaRevisaoConsentimento();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia);
  else inicia();
}

