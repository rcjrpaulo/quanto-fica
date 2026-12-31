import test from 'node:test';
import assert from 'node:assert/strict';
import { arred, brl, brlCurto, num, pct, parseNumero } from '../src/calc/util.js';
import { lerData, iso, somaMeses, somaDias, mesesCompletos, anosCompletos, formataData } from '../src/calc/datas.js';
import { anoVigente, tabelaDoAno, jornadaVigente, avisosProvisorios } from '../src/calc/tabelas.js';
import { tabelas, t26, t27 } from './_tabelas.js';

test('arredondamento meio para cima sem erro de ponto flutuante', () => {
  assert.equal(arred(121.575), 121.58);
  assert.equal(arred(24.195), 24.2);
  assert.equal(arred(1.005), 1.01);
  assert.equal(arred(2.675), 2.68);
  assert.equal(arred(-1.005), -1.01);
  assert.equal(arred(0.004), 0);
});

test('formatação em reais e percentuais', () => {
  assert.equal(brl(1234.5), 'R$\u00a01.234,50');
  assert.equal(brl(0), 'R$\u00a00,00');
  assert.equal(brl(-10), '-R$\u00a010,00');
  assert.equal(brlCurto(5000), 'R$\u00a05.000');
  assert.equal(brlCurto(1621.5), 'R$\u00a01.621,50');
  assert.equal(num(1234567.891), '1.234.567,89');
  assert.equal(pct(0.075), '7,5%');
  assert.equal(pct(0.14), '14%');
  assert.equal(pct(0.133145), '13,3145%');
  assert.equal(pct(0.08531, 2), '8,53%');
});

test('leitura de número digitado no padrão brasileiro', () => {
  assert.equal(parseNumero('5.000,50'), 5000.5);
  assert.equal(parseNumero('R$ 5.000'), 5000);
  assert.equal(parseNumero('5000'), 5000);
  assert.equal(parseNumero('5000.50'), 5000.5);
  assert.equal(parseNumero('1.234.567'), 1234567);
  assert.equal(parseNumero('7,5%'), 7.5);
  assert.equal(parseNumero('0,5'), 0.5);
  assert.ok(Number.isNaN(parseNumero('abc')));
  assert.ok(Number.isNaN(parseNumero('')));
});

test('datas: meses e anos completos', () => {
  assert.equal(iso(somaMeses(lerData('2026-01-31'), 1)), '2026-02-28');
  assert.equal(iso(somaDias(lerData('2026-09-25'), 39)), '2026-11-03');
  assert.equal(mesesCompletos(lerData('2023-03-10'), lerData('2026-09-26')), 42);
  assert.equal(anosCompletos(lerData('2024-07-01'), lerData('2026-06-30')), 1);
  assert.equal(anosCompletos(lerData('2024-07-01'), lerData('2026-07-01')), 2);
  assert.equal(formataData('2026-12-30'), '30/12/2026');
  assert.equal(lerData('2026-02-30'), null);
});

test('tabela vigente pela data', () => {
  assert.equal(anoVigente(tabelas, '2026-12-30'), 2026);
  assert.equal(anoVigente(tabelas, '2027-01-01'), 2027);
  assert.equal(anoVigente(tabelas, '2028-03-01'), 2027);
  assert.equal(anoVigente(tabelas, '2020-03-01'), 2026);
  assert.equal(tabelaDoAno(tabelas, 2027, '2026-12-30').ano, 2027);
  assert.equal(tabelaDoAno(tabelas, 1999, '2026-12-30').ano, 2026);
});

test('jornada e divisor mudam em 16/12 (EC 141/2026)', () => {
  assert.deepEqual(jornadaVigente(t26, '2026-12-15'), { jornadaSemanal: 44, divisorMensal: 220, dsrMetodo: 'dias' });
  assert.deepEqual(jornadaVigente(t26, '2026-12-16'), { jornadaSemanal: 42, divisorMensal: 210, dsrMetodo: 'sexto' });
  assert.deepEqual(jornadaVigente(t27, '2027-06-01'), { jornadaSemanal: 42, divisorMensal: 210, dsrMetodo: 'sexto' });
  assert.equal(jornadaVigente(t27, '2027-12-16').divisorMensal, 200);
});

test('tabelas: consistência interna de todos os anos publicados no site', () => {
  for (const t of Object.values(tabelas)) {
    assert.equal(t.inss.faixas[0].ate, t.salarioMinimo.mensal, 'primeira faixa do INSS = salário mínimo');
    assert.equal(t.inss.faixas.at(-1).ate, t.inss.teto, 'última faixa do INSS = teto');
    assert.equal(t.seguroDesemprego.minimo, t.salarioMinimo.mensal);
    assert.equal(arred(t.irrf.faixas[0].ate * 0.25), t.irrf.descontoSimplificado, 'simplificado = 25% da faixa isenta');
    for (let i = 1; i < t.inss.faixas.length; i++) assert.ok(t.inss.faixas[i].ate > t.inss.faixas[i - 1].ate);
    // a tabela do IR é contínua: nos limites de faixa as duas fórmulas dão (quase) o mesmo imposto
    for (let i = 0; i < t.irrf.faixas.length - 1; i++) {
      const a = t.irrf.faixas[i];
      const b = t.irrf.faixas[i + 1];
      assert.ok(Math.abs(a.ate * a.aliquota - a.deduzir - (a.ate * b.aliquota - b.deduzir)) < 0.02);
    }
  }
  assert.equal(t26.salarioMinimo.mensal, 1621);
  assert.equal(t27.salarioMinimo.mensal, 1743);
  assert.equal(t26.provisorio, false);
  assert.equal(t27.provisorio, true);
  assert.equal(avisosProvisorios(t26, ['inss', 'irrf']).length, 0);
  assert.deepEqual(
    avisosProvisorios(t27, ['inss', 'irrf']).map(a => a.secao),
    ['inss']
  );
});
