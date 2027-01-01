// What the person reads in each situation: filled-in form -> text of the result.
// The expected numbers were worked out by hand with the 2026 table (calculations in the comments).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CALCULATORS, parseValues, resultHtml, defaultValues } from '../src/ui/calculators.js';
import { stackedBar, inssBlock, irrfBlock, renderRaise, receipt, table, resultHeader } from '../src/ui/render.js';
import { readUrl, safeValues, safeValue } from '../src/ui/safe.js';
import { employeeInss } from '../src/calc/inss.js';
import { monthlyIrrf } from '../src/calc/irrf.js';
import { stripTags } from '../src/site/content.js';
import { tables, t26, t27 } from './_tables.js';

const ctx = { t: t26, today: '2026-06-15', base: '/quanto-fica', tables };
/** Text of a calculator's result with the given fields (the rest stay at their defaults). */
const read = (slug, raw = {}, t = t26) =>
  stripTags(resultHtml(slug, { ...defaultValues(CALCULATORS[slug], { ...ctx, t }), ...raw }, t, { ...ctx, t })).replace(
    /&#39;/g,
    "'"
  );
const has = (text, ...snippets) => snippets.forEach(x => assert.ok(text.includes(x), `missing "${x}" in:\n${text}`));
const lacks = (text, ...snippets) =>
  snippets.forEach(x => assert.ok(!text.includes(x), `unexpected "${x}" in:\n${text}`));

test('empty required field: each calculator says what is missing', () => {
  const cases = {
    'salario-liquido': [{ gross: '' }, 'Informe o salário bruto'],
    'salario-bruto': [{ net: '' }, 'Informe o salário líquido'],
    'decimo-terceiro': [{ salary: '' }, 'Informe o salário bruto.'],
    ferias: [{ salary: '' }, 'Informe o salário bruto.'],
    rescisao: [{ hireDate: '' }, 'Informe as datas de admissão e de saída.'],
    'hora-extra': [{ salary: '' }, 'Informe o salário bruto.'],
    'adicional-noturno': [{ salary: '' }, 'Informe o salário bruto.'],
    'valor-hora': [{ salary: '' }, 'Informe o salário bruto.'],
    fgts: [{ salary: '' }, 'Informe o salário bruto.'],
    'seguro-desemprego': [{ salary1: '', salary2: '', salary3: '' }, 'Informe pelo menos um dos últimos salários.'],
    inss: [{ base: '' }, 'Informe o salário bruto.'],
    irrf: [{ income: '' }, 'Informe o rendimento bruto do mês.'],
    'clt-x-pj': [{ revenue: '' }, 'Informe o salário CLT e o faturamento'],
    'juros-compostos': [{ term: '' }, 'Informe o prazo.'],
    'financiamento-price-sac': [{ value: '' }, 'Informe o valor financiado.'],
    'reajuste-salarial': [{ current: '' }, 'Informe o salário atual.'],
  };
  for (const [slug, [raw, expected]] of Object.entries(cases)) has(read(slug, raw), expected);
});

test('net salary with alimony and other deductions shows line by line', () => {
  // 10,000: INSS 988.09; income tax 1,294.55; alimony 1,000; others 200 -> 6,517.36
  const x = read('salario-liquido', { gross: '10000', alimony: '1000', otherPayrollDeductions: '200' });
  has(
    x,
    'Pensão alimentícia menos − R$ 1.000,00',
    'Outros descontos menos − R$ 200,00',
    'Salário líquido R$ 6.517,36',
    'Rendimento acima de R$ 7.350,00 não tem a redução',
    'passa do teto do INSS de 2026'
  );
});

test('income tax with other deductions and a given INSS', () => {
  // 10,000 − 988.09 − 500 = 8,511.91 × 27.5% − 908.73 = 1,432.05
  const x = read('irrf', { income: '10000', inss: '988,09', otherTaxDeductions: '500' });
  has(x, 'Outras deduções menos − R$ 500,00', 'Base com deduções legais R$ 8.511,91', 'R$ 1.432,05');
  has(read('irrf', { income: '4000' }), 'isento com rendimento de R$ 4.000,00', 'fica zerado');
});

test("when the year's rule does not apply the reduction, the text says so instead of citing the income limit", () => {
  const irrf = monthlyIrrf({ income: 5000, inss: 501.51, applyReduction: false }, t26);
  const x = stripTags(irrfBlock(irrf, t26));
  has(x, 'Neste cálculo a redução da Lei 15.270/2025 não foi aplicada.');
  lacks(x, 'Rendimento acima de');
});

test('gross salary: says so when no net amount is exactly the requested one', () => {
  // requested net with a fraction of a cent: 1,000.004 does not exist in money, the closest one that satisfies it is 1,000.01
  has(
    read('salario-bruto', { net: '1000,004' }),
    'o bruto mais próximo dá R$ 1.000,01 líquidos (diferença de R$ 0,01)'
  );
  lacks(read('salario-bruto', { net: '1000,00' }), 'Por causa do arredondamento');
});

test('13th salary: zero months, average of variable pay and alimony', () => {
  has(
    stripTags(
      CALCULATORS['decimo-terceiro'].render(
        CALCULATORS['decimo-terceiro'].calculate({ salary: 3000, months: 0 }, t26),
        t26
      )
    ),
    'Informe quantos meses você trabalhou no ano'
  );
  // (2,000 + 400) = 2,400; INSS 121.575 + 779 × 9% = 191.69 (191.685); 2,400 − 191.69 − 300 = 1,908.31
  const x = read('decimo-terceiro', { salary: '2000', variablePayAverage: '400', alimony: '300' });
  has(
    x,
    'A base inclui R$ 400,00 de média',
    'Pensão alimentícia menos − R$ 300,00',
    'Total líquido das duas parcelas R$ 1.908,31'
  );
});

test('vacation: selling 10 days and paying alimony', () => {
  // calculation in salary.test.js: 3,784.31; minus 500 of alimony
  const x = read('ferias', { salary: '3000', days: '20', soldDays: '10', alimony: '500' });
  has(
    x,
    '20 dias de descanso + 10 dias vendidos',
    'Abono pecuniário (10 dias vendidos) isento de INSS e IR R$ 1.000,00',
    '1/3 sobre o abono isento R$ 333,33',
    'Pensão alimentícia menos − R$ 500,00',
    'Líquido a receber R$ 3.284,31'
  );
});

test('termination: accrued vacation at the regular rate, in double and both periods', () => {
  const e = { salary: '3000', hireDate: '2020-01-01', exitDate: '2026-09-25', type: 'with-cause', fgtsBalance: '0' };
  has(read('rescisao', { ...e, accruedVacation: '1' }), 'Férias vencidas + 1/3 1 período de 30 dias R$ 4.000,00');
  const double = read('rescisao', { ...e, accruedVacation: '1d' });
  has(double, 'Férias vencidas em dobro + 1/3 1 período fora do prazo de concessão R$ 8.000,00');
  lacks(double, 'Férias vencidas + 1/3');
  has(
    read('rescisao', { ...e, accruedVacation: '2' }),
    'R$ 4.000,00',
    'R$ 8.000,00',
    'não dá direito ao seguro-desemprego',
    'não liberado'
  );
});

test('termination: no deductions and a contract end that allows the withdrawal without penalty', () => {
  // salary of R$ 0.05: the 7.5% INSS (0.00375) rounds to zero
  has(
    read('rescisao', {
      salary: '0,05',
      hireDate: '2026-05-01',
      exitDate: '2026-05-30',
      type: 'contract-end',
      fgtsBalance: '100',
    }),
    'Sem descontos R$ 0,00',
    'Você pode sacar (100% do saldo)'
  );
});

test('overtime at 100% and DSR by the days of the month', () => {
  // 2,200 ÷ 220 = 10; 4 h × 20 = 80; DSR 80 ÷ 25 × 5 = 16
  const x = read('hora-extra', {
    salary: '2200',
    divisor: '220',
    hours50: '0',
    hours100: '4',
    dsrMethod: 'days',
    workingDays: '25',
    restDays: '5',
  });
  has(x, '4,00 h com 100% R$ 20,00 por hora R$ 80,00', '÷ 25 dias úteis × 5 descansos R$ 16,00', 'R$ 96,00');
  lacks(x, 'com 50%');
  // 70 h × 60/52.5 × 2.00 = 160; DSR 160 ÷ 25 × 5 = 32
  has(
    read('adicional-noturno', { salary: '2200', divisor: '220', dsrMethod: 'days' }),
    '÷ 25 dias úteis × 5 descansos R$ 32,00',
    'R$ 192,00'
  );
  has(read('adicional-noturno', { salary: '2200', divisor: '220', reducedHour: false }), 'sem hora reduzida');
});

test('FGTS: an existing balance, and a simulation with a balance but no salary', () => {
  has(
    read('fgts', { salary: '3000', months: '1', initialBalance: '1000', annualRate: '0' }),
    'Em 1 mês',
    'Saldo que você já tinha R$ 1.000,00',
    'Saldo estimado R$ 1.240,00'
  );
  const x = read('fgts', { salary: '', initialBalance: '1000', months: '12', annualRate: '3' });
  has(x, 'R$ 1.030,00');
  lacks(x, 'por ano sobre 13º');
});

test('unemployment insurance: explains the bracket used, the floor, the ceiling and the missing time', () => {
  const s = v => ({ salary1: v, salary2: v, salary3: v });
  has(read('seguro-desemprego', s('1800')), 'vale o piso de R$ 1.621,00'); // 80% = 1,440
  has(read('seguro-desemprego', s('2100')), 'Média de até R$ 2.222,17: R$ 2.100,00 × 0,8 = R$ 1.680,00');
  lacks(read('seguro-desemprego', s('2100')), 'centavos arredondados');
  has(
    read('seguro-desemprego', s('3000')),
    'Média entre R$ 2.222,18 e R$ 3.703,99',
    'centavos arredondados para cima R$ 2.167,00'
  );
  has(read('seguro-desemprego', s('9000')), 'parcela fixa no teto de R$ 2.518,65');
  has(
    read('seguro-desemprego', { months: '5', claimNumber: '3' }),
    'pelo menos 6 meses trabalhados na 3ª solicitação ou seguintes; você informou 5'
  );
  has(
    read('seguro-desemprego', { months: '8', claimNumber: '2' }),
    'pelo menos 9 meses trabalhados na 2ª solicitação;'
  );
});

test('self-employed INSS: each plan explains its base', () => {
  const i = (plan, base) => read('inss', { plan, base });
  has(i('individual-standard', '3000'), 'R$ 600,00', 'código de pagamento 1007');
  has(i('individual-standard', '1000'), 'não pode ser menor que o salário mínimo', 'R$ 324,20');
  has(i('optional-standard', '20000'), 'limitada ao teto do INSS', 'R$ 1.695,11');
  has(i('optional-low-income', '3000'), 'sempre o salário mínimo neste plano', 'R$ 81,05');
  const withoutCodes = structuredClone(t26);
  delete withoutCodes.inss.individualContributor.codes;
  lacks(read('inss', { plan: 'individual-pj', base: '4000' }, withoutCodes), 'código de pagamento');
});

test('CLT x PJ: winner, strategy, high profit and the Simples limit', () => {
  has(read('clt-x-pj', { salary: '8000', revenue: '5000' }), 'CLT rende');
  has(
    read('clt-x-pj', { salary: '3000', revenue: '12000', proLabore: '2000' }),
    'Pró-labore informado de R$ 2.000,00 → Anexo V'
  );
  // Annex III with the minimum pró-labore: R$ 1,621.00
  has(
    read('clt-x-pj', { revenue: '10000', activity: 'annex-iii', benefits: '' }),
    'Atividade do Anexo III, pró-labore de R$ 1.621,00'
  );
  has(read('clt-x-pj', { revenue: '100000' }), 'IR sobre lucros acima de R$ 50 mil/mês', '10%');
  has(read('clt-x-pj', { revenue: '62000' }), 'Pró-labore de um salário mínimo, no Anexo V'); // wins in Annex V
  has(read('clt-x-pj', { revenue: '500000' }), 'passa do limite do Simples Nacional');
  // tie: benefits that even out the two sides (calculation in calculation-branches.test.js), here through the module that renders
  const def = CALCULATORS['clt-x-pj'];
  const r = def.calculate({ salary: 3000, benefits: 70812.08 / 12, revenue: 10000, activity: 'annex-iii' }, t26);
  has(stripTags(def.render(r, t26)), 'As duas opções empatam');
});

test('MEI: trucker, opening year and the three situations of the limit', () => {
  has(read('mei', { trucker: true }), 'MEI Caminhoneiro', 'R$ 199,52 por mês'); // 12% of 1,621 = 194.52 + 5 of ISS
  // opened in December: 1 × 6,750
  has(
    read('mei', { openingMonth: '12', billed: '5000' }),
    'Limite proporcional (1 mês) R$ 6.750,00 × 1 R$ 6.750,00',
    'Ainda pode faturar R$ 1.750,00'
  );
  has(read('mei', { billed: '90000' }), 'passou do limite em R$ 9.000,00, mas dentro da tolerância de 20%');
  has(read('mei', { billed: '100000' }), 'mais de 20% (R$ 19.000,00 de excesso)');
  // frozen 2027: 87.15 + 5 = 92.15; with R$ 1.00 of CBS + IBS from March on, 93.15
  has(
    read('mei', {}, t27),
    'R$ 93,15 por mês',
    'R$ 92,15 até a competência de fevereiro',
    'CBS + IBS (a partir de março)'
  );
});

test('interest with a term in months and the raise calculated both ways', () => {
  // 1,000 at 1% a month for 2 months, without contributions: 1,020.10
  has(
    read('juros-compostos', {
      initial: '1000',
      contribution: '0',
      interestRate: '1',
      ratePeriod: 'month',
      term: '2',
      termUnit: 'months',
    }),
    'em 2 meses',
    'R$ 1.020,10'
  );
  has(
    read('reajuste-salarial', { current: '3000', newSalary: '3300' }),
    'Percentual de aumento 10,00%',
    'R$ 3.300,00 ÷ R$ 3.000,00 − 1'
  );
  has(read('reajuste-salarial', { current: '3000', percentage: '-10' }), 'Novo salário R$ 2.700,00', '(−R$ 300,00)');
  lacks(
    stripTags(renderRaise({ mode: 'amount', current: 100, newSalary: 110, difference: 10, percentage: 0.1 })),
    'No bolso'
  );
  lacks(
    stripTags(
      renderRaise({
        mode: 'amount',
        current: 100,
        newSalary: 110,
        difference: 10,
        percentage: 0.1,
        currentNet: 0,
        newNet: 10,
      })
    ),
    'Infinity',
    'NaN'
  );
});

test('parts: header without subtitle, row without type, table without label, empty bar and zero bases', () => {
  assert.ok(!resultHeader('a', 'b').includes('result-sub'));
  assert.match(receipt('', [['a', '1']]), /<tr class="info">/);
  assert.match(table(['x'], [['1']]), /aria-label="Tabela"/);
  assert.match(table(['x'], [['1']], { caption: 'Legenda' }), /aria-label="Legenda"/);
  assert.equal(stackedBar([{ label: 'a', value: 0, className: 'x' }]), '');
  assert.equal(stripTags(inssBlock(employeeInss(0, t26), t26)), 'Sem base para INSS.');
  assert.equal(stripTags(irrfBlock(monthlyIrrf({ income: 0 }, t26), t26)), 'Sem base para Imposto de Renda.');
});

test('input: no values, an unknown field type and a failing read become empty', () => {
  const def = {
    fields: [
      { name: 'a', type: 'money' },
      { name: 'b', type: 'free-text' },
      { name: 'c', type: 'select', options: [{ value: '1' }] },
    ],
  };
  assert.deepEqual(parseValues(def, undefined), { a: '', b: '', c: '1' });
  assert.equal(parseValues(def, { b: '<script>' }).b, '');
  const fail = ({ name }) => {
    if (name === 'a') throw new Error('read blocked');
    return '1';
  };
  assert.deepEqual({ ...safeValues(def, fail) }, { c: '1' });
  assert.deepEqual({ ...readUrl(Object.create(null), def) }, {}, 'address that cannot be read');
  assert.equal(safeValue({ name: 'x', type: 'select' }, '1'), undefined, 'select without declared options');
});
