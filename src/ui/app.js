// Código do navegador: liga os formulários às calculadoras, guarda o que a pessoa digitou
// (só no próprio aparelho, em localStorage) e cuida das preferências de privacidade.
//
// Regras de segurança deste arquivo:
//  - o que vem do endereço da página ou do localStorage passa por seguro.js antes de qualquer uso;
//  - texto vai para a página com textContent/value; o único ponto que escreve HTML é pinta(), que só
//    recebe o resultado dos nossos modelos (números formatados e textos fixos, com esc() no que for texto);
//  - nenhum script de terceiros é carregado sem a pessoa aceitar nas preferências de privacidade.
import { num, parseNumero } from '../calc/util.js';
import { hojeBrasil } from '../calc/datas.js';
import { anoVigente } from '../calc/tabelas.js';
import { CALCULADORAS, padraoDe, visivel, resultadoHtml } from './calculadoras.js';
import { erro } from './render.js';
import {
  leSalvo,
  leEndereco,
  anoSeguro,
  valorSeguro,
  leConsentimento,
  gravaConsentimento,
  idAdsenseValido,
  idGa4Valido,
  chavesDoSite,
} from './seguro.js';

/* global TABELAS */

const PREFIXO = 'qf:';
const CHAVE_PRIVACIDADE = PREFIXO + 'privacidade';

/** Único ponto que escreve HTML na página. O HTML vem sempre de render.js, nunca de texto digitado. */
function pinta(el, htmlDosNossosModelos) {
  el.innerHTML = htmlDosNossosModelos;
}

function guarda(chave, valor) {
  try {
    localStorage.setItem(chave, valor);
    return true;
  } catch (e) {
    return false; // armazenamento indisponível (modo privado, cota): segue sem guardar
  }
}

function busca(chave) {
  try {
    return localStorage.getItem(chave);
  } catch (e) {
    return null;
  }
}

function iniciaCalculadora(form) {
  const slug = form.dataset.calc;
  if (!Object.prototype.hasOwnProperty.call(CALCULADORAS, slug)) return;
  const def = CALCULADORAS[slug];
  const base = document.documentElement.dataset.base || '';
  const saida = document.getElementById('resultado');
  const status = document.getElementById('status');
  const hoje = hojeBrasil();
  const anoPadrao = anoVigente(TABELAS, hoje);
  const selAno = form.elements.ano;
  const chave = PREFIXO + slug;
  const doEndereco = leEndereco(location.search, def);
  const salvo = leSalvo(busca(chave), def);
  const ctrl = nome => form.elements[nome];
  const ctxPadrao = { t: TABELAS[anoPadrao], hoje, base, tabelas: TABELAS };

  if (selAno) selAno.value = anoSeguro(new URLSearchParams(location.search).get('ano'), TABELAS, anoPadrao);
  for (const c of def.campos) {
    const el = ctrl(c.nome);
    if (!el) continue;
    let val;
    if (c.nome in doEndereco) val = doEndereco[c.nome];
    else if (c.nome in salvo) val = salvo[c.nome];
    else if (typeof c.padrao === 'function') val = padraoDe(c, ctxPadrao);
    if (val === undefined || val === null) continue;
    if (c.tipo === 'checkbox') el.checked = val === true;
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
      const el = ctrl(c.nome);
      const caixa = el ? el.closest('[data-campo]') : null;
      if (caixa && c.mostrarSe) caixa.hidden = !visivel(c.mostrarSe, v);
      if (el && c.tipo === 'select' && c.opcoes.some(o => o.se)) {
        let primeiraValida = null;
        for (const op of el.options) {
          const d = c.opcoes.find(o => o.valor === op.value);
          const ok = visivel(d && d.se, v);
          op.hidden = !ok;
          op.disabled = !ok;
          if (ok && primeiraValida === null) primeiraValida = op.value;
        }
        if (el.selectedOptions[0] && el.selectedOptions[0].disabled && primeiraValida !== null)
          el.value = primeiraValida;
      }
    }
  };

  const calcula = () => {
    ajustaVisibilidade();
    const ano = selAno ? anoSeguro(selAno.value, TABELAS, anoPadrao) : String(anoPadrao);
    const t = TABELAS[ano];
    try {
      pinta(saida, resultadoHtml(slug, cru(), t, { t, hoje, base, tabelas: TABELAS }));
    } catch (e) {
      pinta(saida, erro('Não foi possível calcular com esses valores. Confira os campos.'));
    }
    saida.dataset.pronto = '1';
    saida.dataset.ano = ano;
    if (status) {
      const rotulo = saida.querySelector('.res-rotulo');
      const valor = saida.querySelector('.res-valor');
      status.textContent = rotulo && valor ? rotulo.textContent + ': ' + valor.textContent : 'Resultado atualizado.';
    }
  };

  let espera;
  form.addEventListener('input', ev => {
    const alvo = ev.target;
    const campo = alvo && alvo.name ? def.campos.find(c => c.nome === alvo.name) : null;
    if (campo) {
      const v = valorSeguro(campo, alvo.type === 'checkbox' ? alvo.checked : alvo.value);
      if (v === undefined) delete salvo[campo.nome];
      else salvo[campo.nome] = v;
      guarda(chave, JSON.stringify(salvo));
    }
    clearTimeout(espera);
    espera = setTimeout(calcula, 120);
  });
  form.addEventListener('change', calcula);
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    clearTimeout(espera);
    calcula();
    if (window.matchMedia('(max-width: 859px)').matches) saida.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // formata campos de dinheiro ao sair deles
  form.addEventListener('focusout', ev => {
    const el = ev.target;
    if (el && el.dataset && el.dataset.tipo === 'dinheiro' && el.value.trim()) {
      const n = parseNumero(el.value);
      if (Number.isFinite(n)) el.value = num(n);
    }
  });

  const copiar = document.getElementById('copiar-link');
  if (copiar) {
    const textoOriginal = copiar.textContent;
    copiar.addEventListener('click', () => {
      const p = new URLSearchParams();
      const v = cru();
      for (const c of def.campos) {
        const x = valorSeguro(c, v[c.nome]);
        if (x === undefined || x === '' || x === false) continue;
        p.set(c.nome, x === true ? '1' : x);
      }
      if (selAno) p.set('ano', anoSeguro(selAno.value, TABELAS, anoPadrao));
      const link = location.origin + location.pathname + '?' + p.toString();
      const fim = ok => {
        copiar.textContent = ok ? 'Link copiado ✓' : 'Copie: ' + link;
        setTimeout(() => (copiar.textContent = textoOriginal), 4000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(link).then(
          () => fim(true),
          () => fim(false)
        );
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
      location.assign(location.pathname);
    });
  }
  calcula();
}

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

// ----- privacidade: anúncios e estatísticas só existem se configurados, e só carregam depois do "sim" -----

function servicosConfigurados() {
  const d = document.documentElement.dataset;
  return { ads: idAdsenseValido(d.ads) ? d.ads : '', ga: idGa4Valido(d.ga) ? d.ga : '' };
}

function carregaScript(src, attrs) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  for (const k of Object.keys(attrs || {})) s.setAttribute(k, attrs[k]);
  document.head.appendChild(s);
}

let servicosLigados = false;

/** Carrega o que foi aceito. Sem nenhum aceite, não faz nada: nenhuma requisição sai do site. */
function ligaServicos(escolha) {
  const cfg = servicosConfigurados();
  const querAds = !!cfg.ads && escolha.anuncios;
  const querGa = !!cfg.ga && escolha.estatisticas;
  if ((!querAds && !querGa) || servicosLigados) return;
  servicosLigados = true;
  // Consent Mode v2: tudo negado por padrão; só o que foi aceito é liberado, antes de qualquer script do Google
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  window.gtag('consent', 'update', {
    ad_storage: querAds ? 'granted' : 'denied',
    ad_user_data: querAds ? 'granted' : 'denied',
    ad_personalization: querAds ? 'granted' : 'denied',
    analytics_storage: querGa ? 'granted' : 'denied',
  });
  if (querGa) {
    window.gtag('js', new Date());
    window.gtag('config', cfg.ga);
    carregaScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga));
  }
  if (querAds) {
    window.adsbygoogle = window.adsbygoogle || [];
    carregaScript(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.ads),
      { crossorigin: 'anonymous' }
    );
    document.querySelectorAll('ins.adsbygoogle').forEach(() => {
      try {
        window.adsbygoogle.push({});
      } catch (e) {
        /* bloqueador de anúncios */
      }
    });
  }
}

/** Apaga os cookies que os serviços do Google possam ter criado neste domínio (ao revogar ou apagar dados). */
function apagaCookiesDeTerceiros() {
  const nomes = document.cookie
    .split(';')
    .map(c => c.split('=')[0].trim())
    .filter(n => /^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC)/.test(n));
  for (const n of nomes) {
    document.cookie = n + '=; Max-Age=0; path=/';
    document.cookie = n + '=; Max-Age=0; path=/; domain=' + location.hostname;
  }
}

function iniciaPrivacidade() {
  const cfg = servicosConfigurados();
  const temServico = !!cfg.ads || !!cfg.ga;
  const faixa = document.getElementById('consentimento');
  const formularios = Array.from(document.querySelectorAll('[data-privacidade]'));
  const atual = temServico ? leConsentimento(busca(CHAVE_PRIVACIDADE)) : null;

  const marca = escolha => {
    for (const f of formularios) {
      if (f.elements.anuncios) f.elements.anuncios.checked = !!(escolha && escolha.anuncios);
      if (f.elements.estatisticas) f.elements.estatisticas.checked = !!(escolha && escolha.estatisticas);
    }
  };

  const decide = (escolha, form) => {
    const antes = leConsentimento(busca(CHAVE_PRIVACIDADE));
    guarda(CHAVE_PRIVACIDADE, gravaConsentimento(escolha));
    marca(escolha);
    if (faixa) faixa.hidden = true;
    const aviso = form.querySelector('[data-privacidade-status]');
    if (aviso) aviso.textContent = 'Escolha guardada neste aparelho.';
    const revogou = antes && ((antes.anuncios && !escolha.anuncios) || (antes.estatisticas && !escolha.estatisticas));
    if (revogou || servicosLigados) {
      // não dá para "descarregar" um script: apaga os cookies e recarrega a página sem ele
      apagaCookiesDeTerceiros();
      location.reload();
      return;
    }
    ligaServicos(escolha);
  };

  for (const f of formularios) {
    f.addEventListener('submit', ev => ev.preventDefault());
    f.addEventListener('click', ev => {
      const { acao } = ev.target.dataset;
      if (acao === 'recusar') decide({ anuncios: false, estatisticas: false }, f);
      else if (acao === 'aceitar') decide({ anuncios: !!cfg.ads, estatisticas: !!cfg.ga }, f);
      else if (acao === 'salvar')
        decide(
          {
            anuncios: !!(f.elements.anuncios && f.elements.anuncios.checked),
            estatisticas: !!(f.elements.estatisticas && f.elements.estatisticas.checked),
          },
          f
        );
    });
  }

  if (temServico) {
    marca(atual);
    if (atual) ligaServicos(atual);
    else if (faixa) faixa.hidden = false;
  }

  // "Apagar meus dados deste aparelho": remove tudo o que o site guardou (cálculos e escolha de privacidade)
  for (const b of document.querySelectorAll('[data-apagar-dados]')) {
    b.addEventListener('click', () => {
      let apagados = 0;
      for (const area of ['localStorage', 'sessionStorage']) {
        try {
          const chaves = [];
          for (let i = 0; i < window[area].length; i++) chaves.push(window[area].key(i));
          for (const k of chavesDoSite(chaves, PREFIXO)) {
            window[area].removeItem(k);
            apagados++;
          }
        } catch (e) {
          /* armazenamento indisponível */
        }
      }
      apagaCookiesDeTerceiros();
      const aviso = document.querySelector('[data-apagar-status]');
      if (aviso)
        aviso.textContent = apagados
          ? 'Pronto: os dados guardados por este site neste aparelho foram apagados.'
          : 'Não havia dados deste site guardados neste aparelho.';
      marca(null);
      if (temServico && servicosLigados) location.reload();
      else if (temServico && faixa) faixa.hidden = false;
    });
  }
}

/** Se outro site colocar esta página dentro de um quadro (iframe), sai dele ou esconde o conteúdo. */
function evitaEnquadramento() {
  if (window.top === window.self) return;
  try {
    if (window.top.location.origin === window.self.location.origin) return;
  } catch (e) {
    /* origem diferente: segue para o bloqueio */
  }
  document.documentElement.hidden = true;
  try {
    window.top.location = window.self.location.href;
  } catch (e) {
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
