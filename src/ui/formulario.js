// Liga um formulário de calculadora à conta: preenche, recalcula a cada mudança, guarda o que foi digitado
// (só no próprio aparelho) e oferece "copiar link" e "limpar".
//
// Regras de segurança deste arquivo:
//  - o que vem do endereço da página ou do localStorage passa por seguro.js antes de qualquer uso;
//  - texto vai para a página com textContent/value; o único ponto que escreve HTML é pinta(), que só
//    recebe o resultado dos nossos modelos (números formatados e textos fixos, com esc() no que for texto).
import { num, parseNumero } from '../calc/util.js';
import { hojeBrasil } from '../calc/datas.js';
import { anoVigente } from '../calc/tabelas.js';
import { CALCULADORAS, padraoDe, visivel, resultadoHtml } from './calculadoras.js';
import { erro } from './render.js';
import { leSalvo, leEndereco, anoSeguro, valorSeguro } from './seguro.js';
import { busca, guarda, PREFIXO } from './guardado.js';

/* global TABELAS */

/** Único ponto que escreve HTML na página. O HTML vem sempre de render.js, nunca de texto digitado. */
function pinta(el, htmlDosNossosModelos) {
  el.innerHTML = htmlDosNossosModelos;
}

/** Valores crus dos campos, como estão na tela. */
function leFormulario(form, def) {
  const o = {};
  for (const c of def.campos) {
    const el = form.elements[c.nome];
    if (el) o[c.nome] = c.tipo === 'checkbox' ? el.checked : el.value;
  }
  return o;
}

/** Preenche os campos. Prioridade: endereço da página, depois o que ficou salvo, depois o padrão que depende da data. */
function preenche(form, def, { doEndereco, salvo, ctxPadrao }) {
  for (const c of def.campos) {
    const el = form.elements[c.nome];
    if (!el) continue;
    let val;
    if (c.nome in doEndereco) val = doEndereco[c.nome];
    else if (c.nome in salvo) val = salvo[c.nome];
    else if (typeof c.padrao === 'function') val = padraoDe(c, ctxPadrao);
    if (val === undefined || val === null) continue;
    if (c.tipo === 'checkbox') el.checked = val === true;
    else el.value = String(val);
  }
}

/** Esconde as opções que não valem para os outros campos; se a escolhida sumiu, passa para a primeira válida. */
function ajustaOpcoes(el, campo, v) {
  let primeiraValida = null;
  for (const op of el.options) {
    const d = campo.opcoes.find(o => o.valor === op.value);
    const ok = visivel(d && d.se, v);
    op.hidden = !ok;
    op.disabled = !ok;
    if (ok && primeiraValida === null) primeiraValida = op.value;
  }
  if (el.selectedOptions[0] && el.selectedOptions[0].disabled && primeiraValida !== null) el.value = primeiraValida;
}

function ajustaVisibilidade(form, def) {
  const v = leFormulario(form, def);
  for (const c of def.campos) {
    const el = form.elements[c.nome];
    const caixa = el ? el.closest('[data-campo]') : null;
    if (caixa && c.mostrarSe) caixa.hidden = !visivel(c.mostrarSe, v);
    if (el && c.tipo === 'select' && c.opcoes.some(o => o.se)) ajustaOpcoes(el, c, v);
  }
}

/** Anuncia o resultado para leitores de tela. */
function anuncia(status, saida) {
  if (!status) return;
  const rotulo = saida.querySelector('.res-rotulo');
  const valor = saida.querySelector('.res-valor');
  status.textContent = rotulo && valor ? rotulo.textContent + ': ' + valor.textContent : 'Resultado atualizado.';
}

/** Endereço que reabre a calculadora com os mesmos valores. */
function linkPreenchido(form, def, ano) {
  const p = new URLSearchParams();
  const v = leFormulario(form, def);
  for (const c of def.campos) {
    const x = valorSeguro(c, v[c.nome]);
    if (x === undefined || x === '' || x === false) continue;
    p.set(c.nome, x === true ? '1' : x);
  }
  if (ano !== null) p.set('ano', ano);
  return location.origin + location.pathname + '?' + p.toString();
}

function ligaCopiar(monta) {
  const copiar = document.getElementById('copiar-link');
  if (!copiar) return;
  const textoOriginal = copiar.textContent;
  copiar.addEventListener('click', () => {
    const link = monta();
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

function ligaLimpar(chave) {
  const limpar = document.getElementById('limpar');
  if (!limpar) return;
  limpar.addEventListener('click', () => {
    try {
      localStorage.removeItem(chave);
    } catch {
      /* nada a limpar */
    }
    location.assign(location.pathname);
  });
}

/** Formata os campos de dinheiro ao sair deles. */
function formataDinheiro(ev) {
  const el = ev.target;
  if (el && el.dataset && el.dataset.tipo === 'dinheiro' && el.value.trim()) {
    const n = parseNumero(el.value);
    if (Number.isFinite(n)) el.value = num(n);
  }
}

export function iniciaCalculadora(form) {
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
  const salvo = leSalvo(busca(chave), def);
  const anoEscolhido = () => anoSeguro(selAno.value, TABELAS, anoPadrao);

  if (selAno) selAno.value = anoSeguro(new URLSearchParams(location.search).get('ano'), TABELAS, anoPadrao);
  preenche(form, def, {
    doEndereco: leEndereco(location.search, def),
    salvo,
    ctxPadrao: { t: TABELAS[anoPadrao], hoje, base, tabelas: TABELAS },
  });

  const calcula = () => {
    ajustaVisibilidade(form, def);
    const ano = selAno ? anoEscolhido() : String(anoPadrao);
    const t = TABELAS[ano];
    try {
      pinta(saida, resultadoHtml(slug, leFormulario(form, def), t, { t, hoje, base, tabelas: TABELAS }));
    } catch {
      pinta(saida, erro('Não foi possível calcular com esses valores. Confira os campos.'));
    }
    saida.dataset.pronto = '1';
    saida.dataset.ano = ano;
    anuncia(status, saida);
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
  form.addEventListener('focusout', formataDinheiro);
  ligaCopiar(() => linkPreenchido(form, def, selAno ? anoEscolhido() : null));
  ligaLimpar(chave);
  calcula();
}
