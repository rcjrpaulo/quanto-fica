// Data kept by older versions of the site (Portuguese keys and fields) must reach the current format without loss.
// The fixtures below are literal copies of what those versions wrote: do not "update" them.
import test, { before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { CALCULATORS } from '../src/ui/calculators.js';
import { fromParam, optionParam, toParam } from '../src/ui/params.js';
import { parseLegacyConsent, parseLegacyInputs, parseStored, readUrl } from '../src/ui/safe.js';
import { openPage } from './_dom.js';
import { generateSite, TODAY } from './_site.js';
import { tables } from './_tables.js';

const OLD_SALARY = '{"bruto":"3.000,00","dependentes":"2"}';
const OLD_TERMINATION =
  '{"salario":"3.000,00","admissao":"2023-03-10","saida":"2026-09-25","tipo":"pedido-demissao","aviso":"nao-cumprido","feriasVencidas":"1d","saldoFgts":"10.000,00"}';
const OLD_VACATION = '{"salario":"3000","adiantar13":true}';
const OLD_ACCEPTED = '{"v":1,"anuncios":true,"estatisticas":false}';
const OLD_REFUSED = '{"v":1,"anuncios":false,"estatisticas":false}';
const NEW_ACCEPTED = '{"v":2,"ads":true,"analytics":false}';

let site;
let withServices;
before(() => {
  site = generateSite('legacy');
  withServices = generateSite('legacy-services', { QF_CONFIG: 'test/fixtures/consent-config.json' });
});
after(() => {
  site.erase();
  withServices.erase();
});
beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date(TODAY + 'T15:00:00Z') }));
afterEach(() => mock.timers.reset());

const visit = (path, o = {}) =>
  openPage({
    html: (o.services ? withServices : site).page(path + 'index.html'),
    url: `https://rcjrpaulo.github.io/quanto-fica/${path}${o.search ?? '?ano=2026'}`,
    tables,
    ...o,
  });
const contents = p => Object.fromEntries(Object.entries(p.window.localStorage));

/** Storage that reads what is given and refuses to write, like a full quota. */
const fullStorage = data => ({
  data,
  getItem: k => data[k] ?? null,
  setItem: () => {
    throw new Error('quota exceeded');
  },
  removeItem: k => delete data[k],
});

test('old inputs: fill the form, move to the new key and the old key is gone', async () => {
  const p = await visit('salario-liquido/', { stored: { 'qf:salario-liquido': OLD_SALARY } });
  assert.equal(p.field('bruto').value, '3.000,00');
  assert.equal(p.field('dependentes').value, '2');
  assert.equal(p.text('#result .result-value'), 'R$ 2.751,40');
  assert.deepEqual(contents(p), { 'qf:inputs:salario-liquido': '{"gross":"3.000,00","dependents":"2"}' });
});

test('old inputs: choices and dates give the same result as before', async () => {
  const p = await visit('rescisao/', { stored: { 'qf:rescisao': OLD_TERMINATION } });
  assert.equal(p.field('tipo').value, 'pedido-demissao');
  assert.equal(p.field('aviso').value, 'nao-cumprido');
  assert.equal(p.field('feriasVencidas').value, '1d');
  assert.deepEqual(JSON.parse(contents(p)['qf:inputs:rescisao']), {
    salary: '3.000,00',
    hireDate: '2023-03-10',
    exitDate: '2026-09-25',
    type: 'resignation',
    notice: 'not-served',
    accruedVacation: '1d',
    fgtsBalance: '10.000,00',
  });
  const vacation = await visit('ferias/', { stored: { 'qf:ferias': OLD_VACATION } });
  assert.equal(vacation.field('adiantar13').checked, true);
  assert.equal(vacation.text('#result .result-value'), 'R$ 5.131,40');
});

test('old inputs: the second visit changes nothing and the other calculators are left alone', async () => {
  const stored = { 'qf:salario-liquido': OLD_SALARY, 'qf:ferias': OLD_VACATION };
  const first = contents(await visit('salario-liquido/', { stored }));
  assert.equal(first['qf:ferias'], OLD_VACATION);
  assert.deepEqual(contents(await visit('salario-liquido/', { stored: first })), first);
});

test('old inputs: when both formats exist the new one wins and the old one is removed', async () => {
  const p = await visit('salario-liquido/', {
    stored: { 'qf:salario-liquido': OLD_SALARY, 'qf:inputs:salario-liquido': '{"gross":"6000"}' },
  });
  assert.equal(p.field('bruto').value, '6000');
  assert.deepEqual(contents(p), { 'qf:inputs:salario-liquido': '{"gross":"6000"}' });
});

test('old inputs: if the browser refuses to write, the old content is used and kept', async () => {
  const local = fullStorage({ 'qf:salario-liquido': OLD_SALARY });
  const p = await visit('salario-liquido/', { local });
  assert.equal(p.text('#result .result-value'), 'R$ 2.751,40');
  assert.deepEqual(local.data, { 'qf:salario-liquido': OLD_SALARY });
});

test('old inputs: "Limpar" (clear) also removes an old key that could not be migrated', async () => {
  const local = fullStorage({ 'qf:salario-liquido': OLD_SALARY });
  const p = await visit('salario-liquido/', { local });
  p.click('#clear');
  assert.deepEqual(local.data, {});
});

test('old inputs: garbage is discarded and does not break the page', async () => {
  for (const garbage of ['not json', '[1]', 'null', '{"bruto":"<b>1</b>","tipo":"x"}']) {
    const p = await visit('salario-liquido/', { stored: { 'qf:salario-liquido': garbage } });
    assert.equal(p.text('#result .result-value'), 'R$ 4.498,49', garbage);
    assert.deepEqual(contents(p), { 'qf:inputs:salario-liquido': '{}' });
  }
});

test('old privacy choice: a consent stays a consent and a refusal stays a refusal', async () => {
  let p = await visit('', { services: true, stored: { 'qf:privacidade': OLD_ACCEPTED } });
  assert.equal(p.$('#consent').hidden, true);
  assert.equal(p.thirdParties().length, 1);
  assert.match(p.thirdParties()[0], /adsbygoogle/);
  assert.deepEqual(contents(p), { 'qf:privacy': NEW_ACCEPTED });

  p = await visit('', { services: true, stored: { 'qf:privacidade': OLD_REFUSED } });
  assert.equal(p.$('#consent').hidden, true, 'whoever refused is not asked again');
  assert.deepEqual(p.thirdParties(), []);
  assert.deepEqual(contents(p), { 'qf:privacy': '{"v":2,"ads":false,"analytics":false}' });
});

test('old privacy choice: an invalid one asks again and a newer choice is never overwritten', async () => {
  let p = await visit('', { services: true, stored: { 'qf:privacidade': '{"v":1,"anuncios":"true"}' } });
  assert.equal(p.$('#consent').hidden, false);
  assert.deepEqual(p.thirdParties(), []);
  p = await visit('', {
    services: true,
    stored: { 'qf:privacidade': OLD_ACCEPTED, 'qf:privacy': '{"v":2,"ads":false,"analytics":false}' },
  });
  assert.deepEqual(p.thirdParties(), []);
  assert.deepEqual(contents(p), { 'qf:privacy': '{"v":2,"ads":false,"analytics":false}' });
});

test('legacy formats: only the exact old shape is read', () => {
  const def = CALCULATORS['salario-liquido'];
  assert.deepEqual({ ...parseLegacyInputs('{"__proto__":{"bruto":"1"},"bruto":["1"]}', def) }, {});
  assert.deepEqual({ ...parseLegacyInputs('{"bruto":"' + '1'.repeat(5000) + '"}', def) }, {});
  assert.deepEqual({ ...parseStored(OLD_SALARY, def) }, {}, 'the new reader does not understand the old names');
  for (const x of [
    null,
    '{"v":2,"anuncios":true,"estatisticas":true}',
    '{"v":1,"anuncios":true}',
    '[]',
    'x'.repeat(300),
  ])
    assert.equal(parseLegacyConsent(x), null);
  assert.deepEqual(parseLegacyConsent(OLD_ACCEPTED), { ads: true, analytics: false });
});

test('public parameters: every field and option has its own and goes there and back', () => {
  for (const [slug, def] of Object.entries(CALCULATORS)) {
    const params = def.fields.map(f => f.param);
    assert.ok(params.every(Boolean), slug);
    assert.equal(new Set(params).size, params.length, slug);
    for (const field of def.fields.filter(f => f.type === 'select'))
      for (const o of field.options) {
        assert.equal(fromParam(field, toParam(field, o.value)), o.value, `${slug}.${field.name}`);
        assert.deepEqual({ ...readUrl(`?${field.param}=${optionParam(o)}`, def) }, { [field.name]: o.value });
      }
  }
  assert.equal(toParam({ type: 'select', options: [] }, 'x'), 'x');
  assert.equal(fromParam({ type: 'select' }, 'x'), undefined);
  assert.equal(fromParam({ type: 'select', options: [{ value: '1' }] }, 1), '1', 'a number is read as text');
  assert.equal(fromParam({ type: 'select' }, null), null, 'nothing to convert');
});

test('public parameters: the names used by links already shared do not change', () => {
  const names = Object.fromEntries(
    Object.entries(CALCULATORS).map(([slug, def]) => [
      slug,
      def.fields.map(f => f.param + (f.type === 'select' ? `=${f.options.map(optionParam).join('|')}` : '')).join(' '),
    ])
  );
  assert.deepEqual(names, PUBLIC_NAMES);
});

/** Parameters and option values published before the code moved to English, per calculator. */
const PUBLIC_NAMES = {
  'salario-liquido': 'bruto dependentes pensao outrosDescontos',
  'salario-bruto': 'liquido dependentes pensao outrosDescontos',
  rescisao:
    'salario admissao saida tipo=sem-justa-causa|pedido-demissao|justa-causa|acordo|fim-contrato|antecipada-empregador aviso=indenizado|trabalhado|nao-cumprido|dispensado|nenhum diasRestantes feriasVencidas=0|1|1d|2 saldoFgts dependentes adiantamento13 mediaVariaveis',
  ferias: 'salario dias abonoDias=0|10 adiantar13 dependentes mediaVariaveis pensao',
  'decimo-terceiro': 'salario meses=12|11|10|9|8|7|6|5|4|3|2|1 dependentes mediaVariaveis pensao',
  'hora-extra': 'salario divisor=220|210|200|180|150 horas50 horas100 dsrMetodo=sexto|dias diasUteis diasDescanso',
  'adicional-noturno':
    'salario divisor=220|210|200|180|150 horasNoturnas horaReduzida percentual dsrMetodo=sexto|dias diasUteis diasDescanso',
  'valor-hora': 'salario horasSemana=44|42|40|36|30 diasSemana=5|6|4',
  fgts: 'salario meses saldoInicial taxaAnual aprendiz',
  'seguro-desemprego': 'salario1 salario2 salario3 meses solicitacao=1|2|3',
  inss: 'plano=empregado|individual-normal|individual-simplificado|individual-pj|facultativo-normal|facultativo-simplificado|facultativo-baixa-renda base',
  irrf: 'rendimento inss dependentes pensao outrasDeducoes',
  'clt-x-pj':
    'salario beneficios faturamento atividade=fator-r|anexo-iii contador proLabore outrosCustos mesesFaturados dependentes',
  mei: 'atividade=comercio|servicos|ambos caminhoneiro mesAbertura=0|1|2|3|4|5|6|7|8|9|10|11|12 faturado',
  'juros-compostos': 'inicial aporte taxa periodoTaxa=ano|mes prazo unidadePrazo=anos|meses',
  'financiamento-price-sac': 'valor taxa periodoTaxa=ano|mes meses',
  'reajuste-salarial': 'atual percentual novo',
};
