// Gera o HTML do formulário de uma calculadora a partir da definição dos campos.
import { esc } from '../ui/render.js';
import { padraoDe, valoresPadrao, visivel } from '../ui/calculadoras.js';

function campoHtml(c, cru) {
  const id = 'c-' + c.nome;
  const valor = cru[c.nome];
  const ajuda = c.ajuda ? `<small class="ajuda" id="${id}-ajuda">${esc(c.ajuda)}</small>` : '';
  const desc = c.ajuda ? ` aria-describedby="${id}-ajuda"` : '';
  const oculto = c.mostrarSe && !visivel(c.mostrarSe, cru) ? ' hidden' : '';
  const req = c.obrigatorio ? ' required' : '';
  let dentro;
  if (c.tipo === 'checkbox') {
    return `<div class="campo" data-campo="${c.nome}"${oculto}><label class="marcar"><input type="checkbox" name="${c.nome}" id="${id}"${valor ? ' checked' : ''}${desc}> <span>${esc(c.rotulo)}</span></label>${ajuda}</div>`;
  }
  if (c.tipo === 'select') {
    const ops = c.opcoes
      .map(o => {
        const ok = visivel(o.se, cru);
        return `<option value="${esc(o.valor)}"${String(valor) === o.valor ? ' selected' : ''}${ok ? '' : ' hidden disabled'}>${esc(o.rotulo)}</option>`;
      })
      .join('');
    dentro = `<select name="${c.nome}" id="${id}"${desc}>${ops}</select>`;
  } else if (c.tipo === 'data') {
    dentro = `<input type="date" name="${c.nome}" id="${id}" value="${esc(valor)}"${req}${desc}>`;
  } else {
    const modo = c.tipo === 'inteiro' ? 'numeric' : 'decimal';
    const input = `<input type="text" inputmode="${modo}" name="${c.nome}" id="${id}" value="${esc(valor)}" autocomplete="off" data-tipo="${c.tipo}"${req}${desc}>`;
    if (c.tipo === 'dinheiro') dentro = `<div class="entrada"><span aria-hidden="true">R$</span>${input}</div>`;
    else if (c.tipo === 'percentual') dentro = `<div class="entrada">${input}<span aria-hidden="true">%</span></div>`;
    else if (c.sufixo) dentro = `<div class="entrada">${input}<span aria-hidden="true">${esc(c.sufixo)}</span></div>`;
    else dentro = input;
  }
  return `<div class="campo" data-campo="${c.nome}"${oculto}><label for="${id}">${esc(c.rotulo)}</label>${dentro}${ajuda}</div>`;
}

export function formulario(slug, def, ctx, tabelas) {
  const cru = valoresPadrao(def, ctx);
  const simples = def.campos.filter(c => !c.avancado);
  const avancados = def.campos.filter(c => c.avancado);
  let h = `<form class="ficha" data-calc="${slug}" action="" method="get" novalidate><h2>Seus dados</h2>`;
  h += simples.map(c => campoHtml(c, cru)).join('');
  if (avancados.length)
    h += `<details class="mais-opcoes"><summary>Mais opções</summary>${avancados.map(c => campoHtml(c, cru)).join('')}</details>`;
  if (def.secoes) {
    const anos = Object.keys(tabelas).sort();
    h += `<div class="campo"><label for="c-ano">Ano da tabela</label><select name="ano" id="c-ano">${anos
      .map(
        a =>
          `<option value="${a}"${Number(a) === ctx.ano ? ' selected' : ''}>${a}${tabelas[a].provisorio ? ' (parte provisória)' : ''}</option>`
      )
      .join('')}</select></div>`;
  }
  h += `<button class="botao largo" type="submit">Calcular</button>`;
  h += `<div class="acoes"><button type="button" class="botao leve" id="copiar-link">Copiar link deste cálculo</button><button type="button" class="botao leve" id="limpar">Limpar</button></div>`;
  h += `</form>`;
  return { html: h, cru };
}

export { padraoDe };
