import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rescisao,
  avisoPrevioDias,
  avosDecimo,
  avosFerias,
  diasSaldo,
  anosDeCasa,
  avisosPermitidos,
} from '../src/calc/rescisao.js';
import { lerData } from '../src/calc/datas.js';
import { t26 } from './_tabelas.js';

const d = lerData;
const valor = (r, chave) =>
  (r.verbas.find(v => v.chave === chave) || r.descontos.find(v => v.chave === chave) || { valor: 0 }).valor;

test('aviso prévio proporcional (Lei 12.506): 30 dias + 3 por ano completo, até 90', () => {
  assert.equal(avisoPrevioDias(0, t26), 30);
  assert.equal(avisoPrevioDias(1, t26), 33);
  assert.equal(avisoPrevioDias(2, t26), 36);
  assert.equal(avisoPrevioDias(10, t26), 60);
  assert.equal(avisoPrevioDias(20, t26), 90);
  assert.equal(avisoPrevioDias(35, t26), 90);
});

test('anos de casa contam o último dia trabalhado', () => {
  assert.equal(anosDeCasa(d('2025-07-01'), d('2026-06-29')), 0);
  assert.equal(anosDeCasa(d('2025-07-01'), d('2026-06-30')), 1);
  assert.equal(anosDeCasa(d('2016-07-01'), d('2026-06-30')), 10);
});

test('avos de 13º: mês conta com 15 dias ou mais', () => {
  assert.equal(avosDecimo(d('2026-01-01'), d('2026-06-14'), t26), 5);
  assert.equal(avosDecimo(d('2026-01-01'), d('2026-06-15'), t26), 6);
  assert.equal(avosDecimo(d('2026-01-17'), d('2026-12-31'), t26), 12); // 15 dias em janeiro
  assert.equal(avosDecimo(d('2026-01-18'), d('2026-12-31'), t26), 11); // 14 dias em janeiro
  assert.equal(avosDecimo(d('2026-02-14'), d('2026-02-28'), t26), 1); // 15 dias em fevereiro
  assert.equal(avosDecimo(d('2026-01-01'), d('2027-01-20'), t26), 13); // projeção que vira o ano
});

test('avos de férias proporcionais: meses do período aquisitivo, fração a partir de 15 dias', () => {
  assert.equal(avosFerias(d('2023-03-10'), d('2026-09-25'), t26).avos, 7); // 6 meses + 16 dias
  assert.equal(avosFerias(d('2023-03-10'), d('2026-09-23'), t26).avos, 6); // 6 meses + 14 dias
  assert.equal(avosFerias(d('2023-03-10'), d('2026-09-24'), t26).avos, 7); // 6 meses + 15 dias
  const exato = avosFerias(d('2024-07-01'), d('2026-06-30'), t26); // 2 anos certinhos
  assert.equal(exato.avos, 0);
  assert.equal(exato.periodosCompletos, 2);
  assert.equal(avosFerias(d('2026-01-01'), d('2026-01-10'), t26).avos, 0);
});

test('dias de saldo de salário (mês comercial de 30 dias)', () => {
  assert.equal(diasSaldo(d('2020-01-01'), d('2026-09-25')), 25);
  assert.equal(diasSaldo(d('2020-01-01'), d('2026-10-31')), 30);
  assert.equal(diasSaldo(d('2020-01-01'), d('2026-02-28')), 30);
  assert.equal(diasSaldo(d('2026-09-10'), d('2026-09-25')), 16);
});

const base = { salario: 3000, admissao: '2023-03-10', saida: '2026-09-25', saldoFgts: 10000 };

test('sem justa causa com aviso indenizado (conta completa à mão)', () => {
  const r = rescisao({ ...base, tipo: 'sem-justa-causa', aviso: 'indenizado' }, t26);
  assert.equal(r.tempo.anos, 3);
  assert.equal(r.avisoPrevio.dias, 39);
  assert.equal(r.datas.projetada, '2026-11-03');
  assert.equal(valor(r, 'saldo'), 2500); // 25 dias × 100
  assert.equal(valor(r, 'aviso'), 3900); // 39 dias × 100
  assert.equal(valor(r, 'decimo'), 2250); // 9/12
  assert.equal(valor(r, 'decimoAviso'), 250); // outubro entra pela projeção
  assert.equal(valor(r, 'feriasProp'), 2333.33); // 7/12 + 1/3
  assert.equal(valor(r, 'feriasAviso'), 333.33); // 1/12 + 1/3
  assert.equal(r.totalVerbas, 11566.66);
  assert.equal(valor(r, 'inssSaldo'), 200.69); // 121,575 + 879 × 9%
  assert.equal(valor(r, 'inss13'), 200.69); // sobre 2.500 de 13º
  assert.equal(valor(r, 'irSaldo'), 0);
  assert.equal(valor(r, 'ir13'), 0);
  assert.equal(r.liquido, 11165.28);
  // FGTS: 8% × (2.500 + 3.900 + 2.500) = 712; multa 40% × 10.712 = 4.284,80
  assert.equal(r.fgts.depositoRescisao, 712);
  assert.equal(r.fgts.multa, 4284.8);
  assert.equal(r.fgts.totalSaque, 14996.8);
  assert.equal(r.seguroDesemprego, true);
  assert.equal(r.totalGeral, 26162.08);
});

test('pedido de demissão com aviso não cumprido', () => {
  const r = rescisao({ ...base, tipo: 'pedido-demissao', aviso: 'nao-cumprido' }, t26);
  assert.equal(r.totalVerbas, 7083.33); // 2.500 + 2.250 + 2.333,33
  assert.equal(valor(r, 'inss13'), 178.19); // sobre 2.250: 121,575 + 629 × 9%
  assert.equal(valor(r, 'avisoDesconto'), 3000);
  assert.equal(r.liquido, 3704.45);
  assert.equal(r.fgts.multa, 0);
  assert.equal(r.fgts.totalSaque, 0);
  assert.equal(r.seguroDesemprego, false);
  // dispensado do aviso: sem o desconto
  assert.equal(rescisao({ ...base, tipo: 'pedido-demissao', aviso: 'dispensado' }, t26).liquido, 6704.45);
});

test('justa causa: só saldo de salário e férias vencidas', () => {
  let r = rescisao({ ...base, tipo: 'justa-causa' }, t26);
  assert.equal(r.totalVerbas, 2500);
  assert.equal(r.liquido, 2299.31);
  assert.equal(r.fgts.totalSaque, 0);
  r = rescisao({ ...base, tipo: 'justa-causa', feriasVencidasSimples: 1 }, t26);
  assert.equal(valor(r, 'feriasVencidas'), 4000);
  assert.equal(r.liquido, 6299.31); // férias indenizadas não têm INSS nem IR
});

test('acordo do art. 484-A: metade do aviso, multa de 20%, saque de 80%', () => {
  const r = rescisao({ ...base, tipo: 'acordo', aviso: 'indenizado' }, t26);
  assert.equal(r.avisoPrevio.diasIndenizados, 19.5);
  assert.equal(valor(r, 'aviso'), 1950);
  assert.equal(r.datas.projetada, '2026-10-14');
  assert.equal(valor(r, 'decimoAviso'), 0); // 14 dias em outubro não formam avo
  assert.equal(r.totalVerbas, 9033.33);
  assert.equal(r.liquido, 8654.45);
  assert.equal(r.fgts.depositoRescisao, 536);
  assert.equal(r.fgts.multa, 2107.2); // 20% × 10.536
  assert.equal(r.fgts.saqueSaldo, 8428.8); // 80% × 10.536
  assert.equal(r.seguroDesemprego, false);
});

test('fim de contrato de experiência: sem aviso e sem multa', () => {
  const r = rescisao({ salario: 2000, admissao: '2026-03-02', saida: '2026-05-30', tipo: 'fim-contrato' }, t26);
  // saldo 30 dias (2.000); 13º: mar (30), abr, mai -> 3/12 = 500; férias 2 meses + 29 dias -> 3/12 + 1/3 = 666,67
  assert.equal(valor(r, 'saldo'), 2000);
  assert.equal(valor(r, 'decimo'), 500);
  assert.equal(valor(r, 'feriasProp'), 666.67);
  assert.equal(valor(r, 'aviso'), 0);
  assert.equal(r.fgts.multa, 0);
  assert.equal(r.fgts.percentualSaque, 1);
  assert.equal(r.fgts.estimado, true);
});

test('contrato a prazo rompido antes pela empresa: metade dos dias restantes e multa de 40%', () => {
  const r = rescisao(
    {
      salario: 3000,
      admissao: '2026-03-02',
      saida: '2026-04-15',
      tipo: 'antecipada-empregador',
      diasRestantes: 45,
      saldoFgts: 240,
    },
    t26
  );
  assert.equal(valor(r, 'art479'), 2250); // 45 × 100 ÷ 2
  assert.equal(r.fgts.percentualMulta, 0.4);
});

test('férias vencidas em dobro, adiantamento de 13º e IR sobre saldo alto', () => {
  const r = rescisao(
    {
      salario: 12000,
      admissao: '2020-01-01',
      saida: '2026-06-30',
      tipo: 'sem-justa-causa',
      aviso: 'trabalhado',
      feriasVencidasSimples: 1,
      feriasVencidasDobro: 1,
      adiantamento13: 1000,
      saldoFgts: 50000,
    },
    t26
  );
  assert.equal(valor(r, 'saldo'), 12000);
  assert.equal(valor(r, 'aviso'), 0); // trabalhado: já está no saldo
  assert.equal(valor(r, 'feriasVencidas'), 16000);
  assert.equal(valor(r, 'feriasDobro'), 32000);
  assert.equal(valor(r, 'decimo'), 6000);
  assert.equal(valor(r, 'feriasProp'), 8000); // 6/12 + 1/3
  assert.equal(valor(r, 'inssSaldo'), 988.09);
  // IR do saldo: base 12.000 − 988,09 = 11.011,91 -> 2.119,55
  assert.equal(valor(r, 'irSaldo'), 2119.55);
  // 13º de 6.000: INSS 641,51; IR 385,10
  assert.equal(valor(r, 'inss13'), 641.51);
  assert.equal(valor(r, 'ir13'), 385.1);
  assert.equal(valor(r, 'adiantamento13'), 1000);
});

test('entradas inválidas e combinações impossíveis', () => {
  assert.ok(rescisao({ salario: 3000, admissao: '2026-05-01', saida: '2026-04-01' }, t26).erro);
  assert.ok(rescisao({ salario: 3000, admissao: '', saida: '2026-04-01' }, t26).erro);
  assert.ok(rescisao({ salario: 0, admissao: '2025-01-01', saida: '2026-04-01' }, t26).erro);
  // pedido de demissão não tem aviso indenizado pela empresa: cai no padrão (trabalhado)
  assert.equal(rescisao({ ...base, tipo: 'pedido-demissao', aviso: 'indenizado' }, t26).aviso, 'trabalhado');
  assert.deepEqual(avisosPermitidos('justa-causa'), ['nenhum']);
});

test('saldo de salário: "1 dia trabalhado" no singular e "25 dias trabalhados" no plural', () => {
  const detalhe = saida =>
    JSON.stringify(
      rescisao({ ...base, tipo: 'sem-justa-causa', aviso: 'indenizado', saida }, t26).verbas.find(
        v => v.chave === 'saldo'
      )
    );
  assert.match(detalhe('2026-09-01'), /1 dia trabalhado no mês/);
  assert.match(detalhe('2026-09-25'), /25 dias trabalhados no mês/);
});
