// Generates the HTML of a calculator's form from the field definitions.
import { esc } from '../ui/render.js';
import { optionParam, YEAR_PARAM } from '../ui/params.js';
import { defaultFor, defaultValues, isVisible } from '../ui/calculators.js';

function fieldHtml(c, raw) {
  const id = 'c-' + c.name;
  const value = raw[c.name];
  const help = c.help ? `<small class="help" id="${id}-help">${esc(c.help)}</small>` : '';
  const describedBy = c.help ? ` aria-describedby="${id}-help"` : '';
  const hiddenAttr = c.showIf && !isVisible(c.showIf, raw) ? ' hidden' : '';
  const req = c.required ? ' required' : '';
  let inner;
  if (c.type === 'checkbox') {
    return `<div class="field" data-field="${c.name}"${hiddenAttr}><label class="check-label"><input type="checkbox" name="${c.param}" id="${id}"${value ? ' checked' : ''}${describedBy}> <span>${esc(c.label)}</span></label>${help}</div>`;
  }
  if (c.type === 'select') {
    const ops = c.options
      .map(o => {
        const ok = isVisible(o.showIf, raw);
        return `<option value="${esc(optionParam(o))}"${String(value) === o.value ? ' selected' : ''}${ok ? '' : ' hidden disabled'}>${esc(o.label)}</option>`;
      })
      .join('');
    inner = `<select name="${c.param}" id="${id}"${describedBy}>${ops}</select>`;
  } else if (c.type === 'date') {
    inner = `<input type="date" name="${c.param}" id="${id}" value="${esc(value)}"${req}${describedBy}>`;
  } else {
    const mode = c.type === 'integer' ? 'numeric' : 'decimal';
    const input = `<input type="text" inputmode="${mode}" name="${c.param}" id="${id}" value="${esc(value)}" autocomplete="off" data-type="${c.type}"${req}${describedBy}>`;
    if (c.type === 'money') inner = `<div class="input-group"><span aria-hidden="true">R$</span>${input}</div>`;
    else if (c.type === 'percent') inner = `<div class="input-group">${input}<span aria-hidden="true">%</span></div>`;
    else if (c.suffix)
      inner = `<div class="input-group">${input}<span aria-hidden="true">${esc(c.suffix)}</span></div>`;
    else inner = input;
  }
  return `<div class="field" data-field="${c.name}"${hiddenAttr}><label for="${id}">${esc(c.label)}</label>${inner}${help}</div>`;
}

export function calculatorForm(slug, def, ctx, tables) {
  const raw = defaultValues(def, ctx);
  const basicFields = def.fields.filter(c => !c.advanced);
  const advancedFields = def.fields.filter(c => c.advanced);
  let h = `<form class="form-sheet" data-calc="${slug}" action="" method="get" novalidate><h2>Seus dados</h2>`;
  h += basicFields.map(c => fieldHtml(c, raw)).join('');
  if (advancedFields.length)
    h += `<details class="more-options"><summary>Mais opções</summary>${advancedFields.map(c => fieldHtml(c, raw)).join('')}</details>`;
  if (def.sections) {
    const years = Object.keys(tables).sort();
    h += `<div class="field"><label for="c-year">Ano da tabela</label><select name="${YEAR_PARAM}" id="c-year">${years
      .map(
        a =>
          `<option value="${a}"${Number(a) === ctx.year ? ' selected' : ''}>${a}${tables[a].provisional ? ' (parte provisória)' : ''}</option>`
      )
      .join('')}</select></div>`;
  }
  h += `<button class="button full-width" type="submit">Calcular</button>`;
  h += `<div class="actions"><button type="button" class="button light" id="copy-link">Copiar link deste cálculo</button><button type="button" class="button light" id="clear">Limpar</button></div>`;
  h += `</form>`;
  return { html: h, raw };
}

export { defaultFor };
