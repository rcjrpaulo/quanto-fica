// Catálogo das calculadoras: campos do formulário, como calcular e como mostrar (as definições ficam em
// src/ui/calculadoras/, uma por assunto). Usado pelo build (gera o formulário e o exemplo inicial) e pelo
// navegador (resultado ao vivo).
import { parseNumero } from '../calc/util.js';
import { DE_SALARIO } from './calculadoras/salario.js';
import { DE_DEMISSAO } from './calculadoras/demissao.js';
import { DE_JORNADA } from './calculadoras/jornada.js';
import { DE_PJ } from './calculadoras/pj.js';
import { DE_FINANCAS } from './calculadoras/financas.js';
import { dataValida } from './seguro.js';

const LIMITE_NUMERO = 1e12;

export const CATEGORIAS = {
  salario: 'Salário e descontos',
  demissao: 'Demissão e direitos',
  jornada: 'Jornada e horas',
  pj: 'PJ e MEI',
  financas: 'Dinheiro e juros',
};

const DEFINICOES = { ...DE_SALARIO, ...DE_DEMISSAO, ...DE_JORNADA, ...DE_PJ, ...DE_FINANCAS };

/** Ordem em que as calculadoras aparecem no início, no índice e no rodapé. */
const ORDEM = [
  'salario-liquido',
  'salario-bruto',
  'rescisao',
  'ferias',
  'decimo-terceiro',
  'hora-extra',
  'adicional-noturno',
  'valor-hora',
  'fgts',
  'seguro-desemprego',
  'inss',
  'irrf',
  'clt-x-pj',
  'mei',
  'juros-compostos',
  'financiamento-price-sac',
  'reajuste-salarial',
];

export const CALCULADORAS = Object.fromEntries(ORDEM.map(slug => [slug, DEFINICOES[slug]]));

/** Valor padrão de um campo (alguns dependem da data e da tabela). */
export function padraoDe(campo, ctx) {
  return typeof campo.padrao === 'function' ? campo.padrao(ctx) : campo.padrao;
}

/** Número digitado pela pessoa: só passa se for finito e de tamanho plausível; senão vira campo vazio. */
function numeroOuVazio(x, ajusta = n => n) {
  const n = parseNumero(x);
  return Number.isFinite(n) && Math.abs(n) <= LIMITE_NUMERO ? ajusta(n) : '';
}

/** Conversão de cada tipo de campo: do texto do formulário para o valor que o cálculo espera. */
const CONVERSORES = {
  dinheiro: x => numeroOuVazio(x),
  numero: x => numeroOuVazio(x),
  inteiro: x => numeroOuVazio(x, Math.trunc),
  percentual: x => numeroOuVazio(x, n => n / 100),
  checkbox: x => x === true || x === '1' || x === 'on' || x === 'true',
  data: x => (dataValida(x) ? String(x) : ''),
  select: (x, campo) => (campo.opcoes.some(o => o.valor === String(x)) ? String(x) : campo.opcoes[0].valor),
};

/**
 * Converte os valores crus do formulário (texto) nos tipos que os cálculos esperam.
 * É também a validação: o que sai daqui é número, booleano, data AAAA-MM-DD válida ou uma das opções
 * declaradas no campo. Texto livre nunca passa adiante.
 */
export function lerValores(def, cru) {
  const v = {};
  const origem = cru || {};
  for (const c of def.campos) {
    const x = Object.prototype.hasOwnProperty.call(origem, c.nome) ? origem[c.nome] : undefined;
    const converte = CONVERSORES[c.tipo];
    v[c.nome] = converte ? converte(x, c) : '';
  }
  return v;
}

/** Valores crus padrão de uma calculadora. */
export function valoresPadrao(def, ctx) {
  const cru = {};
  for (const c of def.campos) {
    const p = padraoDe(c, ctx);
    cru[c.nome] = c.tipo === 'checkbox' ? !!p : p === undefined || p === null ? '' : String(p);
  }
  return cru;
}

/** Um campo/opção está visível para os valores atuais? */
export function visivel(regra, cru) {
  return !regra || regra.em.includes(String(cru[regra.campo]));
}

/** Calcula e devolve o HTML do resultado. */
export function resultadoHtml(slug, cru, t, ctx) {
  const def = CALCULADORAS[slug];
  const v = lerValores(def, cru);
  const r = def.calcular(v, t, ctx);
  return def.mostrar(r, t, ctx);
}
