import test from 'node:test';
import assert from 'node:assert/strict';
import { inssEmpregado, inssContribuinte } from '../src/calc/inss.js';
import { irrfMensal, impostoPelaTabela, reducaoMensal } from '../src/calc/irrf.js';
import { salarioLiquido, brutoParaLiquido, custoEmpresa } from '../src/calc/salario.js';
import { decimoTerceiro } from '../src/calc/decimo.js';
import { ferias, anualClt } from '../src/calc/ferias.js';
import { t26, t27 } from './_tabelas.js';

// Todos os valores esperados abaixo foram calculados à mão (ver comentários).

test('INSS 2026: limites de cada faixa', () => {
  // 1.621,00 × 7,5% = 121,575 -> 121,58
  assert.equal(inssEmpregado(1621, t26).valor, 121.58);
  // + (2.902,84 − 1.621,00) × 9% = 115,3656 -> total 236,9406
  assert.equal(inssEmpregado(2902.84, t26).valor, 236.94);
  // + (4.354,27 − 2.902,84) × 12% = 174,1716 -> total 411,1122
  assert.equal(inssEmpregado(4354.27, t26).valor, 411.11);
  // + (8.475,55 − 4.354,27) × 14% = 576,9792 -> total 988,0914
  assert.equal(inssEmpregado(8475.55, t26).valor, 988.09);
  assert.equal(inssEmpregado(8475.56, t26).valor, 988.09);
  assert.equal(inssEmpregado(30000, t26).valor, 988.09);
  assert.equal(inssEmpregado(30000, t26).acimaDoTeto, true);
  assert.equal(inssEmpregado(0, t26).valor, 0);
});

test('INSS 2026: valores no meio das faixas e detalhamento', () => {
  // 3.000: 236,9406 + 97,16 × 12% (11,6592) = 248,5998
  const r = inssEmpregado(3000, t26);
  assert.equal(r.valor, 248.6);
  assert.equal(r.faixas.length, 3);
  assert.deepEqual(
    r.faixas.map(f => f.aliquota),
    [0.075, 0.09, 0.12]
  );
  assert.equal(r.faixas[2].fatia, 97.16);
  // 5.000: 411,1122 + 645,73 × 14% (90,4022) = 501,5144
  assert.equal(inssEmpregado(5000, t26).valor, 501.51);
  // 1.000 (abaixo do mínimo, ex.: jornada parcial): 75,00
  assert.equal(inssEmpregado(1000, t26).valor, 75);
});

test('INSS 2027 provisório: piso no novo mínimo, demais faixas de 2026', () => {
  // 1.743 × 7,5% = 130,725 -> 130,73
  assert.equal(inssEmpregado(1743, t27).valor, 130.73);
  // 3.000: 130,725 + (2.902,84 − 1.743) × 9% (104,3856) + 97,16 × 12% (11,6592) = 246,7698
  assert.equal(inssEmpregado(3000, t27).valor, 246.77);
});

test('INSS de contribuinte individual e facultativo (2026)', () => {
  assert.equal(inssContribuinte(3000, 'individual-normal', t26).valor, 600);
  assert.equal(inssContribuinte(500, 'individual-normal', t26).valor, 324.2); // mínimo: 20% de 1.621
  assert.equal(inssContribuinte(20000, 'facultativo-normal', t26).valor, 1695.11); // teto: 20% de 8.475,55
  assert.equal(inssContribuinte(3000, 'individual-simplificado', t26).valor, 178.31); // 11% de 1.621
  assert.equal(inssContribuinte(0, 'facultativo-baixa-renda', t26).valor, 81.05); // 5% de 1.621
  assert.equal(inssContribuinte(4000, 'individual-pj', t26).valor, 440);
  assert.equal(inssContribuinte(10000, 'individual-pj', t26).valor, 932.31); // 11% do teto
  assert.equal(inssContribuinte(3000, 'individual-normal', t26).codigo, '1007');
});

test('tabela progressiva do IR: limites de faixa', () => {
  assert.equal(impostoPelaTabela(2428.8, t26).valor, 0);
  assert.equal(impostoPelaTabela(2428.81, t26).faixa, 2);
  // 2.826,65 × 7,5% − 182,16 = 29,84
  assert.equal(impostoPelaTabela(2826.65, t26).valor, 29.84);
  // 3.751,05 × 15% − 394,16 = 168,50
  assert.equal(impostoPelaTabela(3751.05, t26).valor, 168.5);
  // 4.664,68 × 22,5% − 675,49 = 374,06
  assert.equal(impostoPelaTabela(4664.68, t26).valor, 374.06);
  // 10.000 × 27,5% − 908,73 = 1.841,27
  assert.equal(impostoPelaTabela(10000, t26).valor, 1841.27);
});

test('redução da Lei 15.270/2025: limites', () => {
  assert.deepEqual(reducaoMensal(5000, 312.89, t26), { valor: 312.89, tipo: 'total', teorica: 312.89 });
  assert.equal(reducaoMensal(4000, 100, t26).valor, 100); // nunca passa do imposto
  // 5.000,01: 978,62 − 0,133145 × 5.000,01 = 312,89
  assert.equal(reducaoMensal(5000.01, 400, t26).valor, 312.89);
  // 6.000: 978,62 − 798,87 = 179,75
  assert.equal(reducaoMensal(6000, 564.85, t26).valor, 179.75);
  // 7.350: 978,62 − 978,61575 = 0,00
  assert.equal(reducaoMensal(7350, 884.13, t26).valor, 0);
  assert.equal(reducaoMensal(7350.01, 884.13, t26).tipo, 'nenhuma');
});

test('exemplos oficiais (comunicado MGI/Sipec 566295 e Receita): só desconto simplificado', () => {
  const ir = rendimento => irrfMensal({ rendimento, inss: 0 }, t26);
  assert.equal(ir(4000).valor, 0);
  assert.equal(ir(5000).impostoAntesDaReducao, 312.89);
  assert.equal(ir(5000).valor, 0);
  assert.equal(ir(5250).impostoAntesDaReducao, 369.14);
  assert.equal(ir(5250).reducao.valor, 279.61);
  assert.equal(ir(5250).valor, 89.53);
  assert.equal(ir(6000).impostoAntesDaReducao, 574.29);
  assert.equal(ir(6000).valor, 394.54);
  // 7.350 com dedução previdenciária de 838,60: base 6.511,40 -> 881,91, sem redução
  assert.equal(irrfMensal({ rendimento: 7350, inss: 838.6 }, t26).valor, 881.91);
});

test('salário líquido 2026: casos calculados à mão', () => {
  // mínimo: 1.621 − 121,58 = 1.499,42
  assert.equal(salarioLiquido({ bruto: 1621 }, t26).liquido, 1499.42);
  // 3.000: INSS 248,60; simplificado -> base 2.392,80 (isenta)
  let r = salarioLiquido({ bruto: 3000 }, t26);
  assert.equal(r.irrf.metodo, 'simplificado');
  assert.equal(r.irrf.valor, 0);
  assert.equal(r.liquido, 2751.4);
  assert.equal(r.fgts, 240);
  // 5.000: INSS 501,51; IR 312,89 zerado pela redução
  r = salarioLiquido({ bruto: 5000 }, t26);
  assert.equal(r.irrf.impostoAntesDaReducao, 312.89);
  assert.equal(r.irrf.valor, 0);
  assert.equal(r.liquido, 4498.49);
  // 5.250: INSS 536,51; IR 369,14 − 279,61 = 89,53
  r = salarioLiquido({ bruto: 5250 }, t26);
  assert.equal(r.inss.valor, 536.51);
  assert.equal(r.irrf.valor, 89.53);
  assert.equal(r.liquido, 4623.96);
  // 6.000: INSS 641,51 > 607,20 -> deduções legais; base 5.358,49; IR 564,85 − 179,75 = 385,10
  r = salarioLiquido({ bruto: 6000 }, t26);
  assert.equal(r.irrf.metodo, 'legal');
  assert.equal(r.irrf.base, 5358.49);
  assert.equal(r.irrf.impostoAntesDaReducao, 564.85);
  assert.equal(r.irrf.valor, 385.1);
  assert.equal(r.liquido, 4973.39);
  // 7.350: INSS 830,51; base 6.519,49; IR 884,13; redução 0
  r = salarioLiquido({ bruto: 7350 }, t26);
  assert.equal(r.irrf.valor, 884.13);
  assert.equal(r.liquido, 5635.36);
  // 10.000: INSS 988,09; base 9.011,91; IR 1.569,55
  r = salarioLiquido({ bruto: 10000 }, t26);
  assert.equal(r.irrf.valor, 1569.55);
  assert.equal(r.liquido, 7442.36);
});

test('salário líquido: dependentes, pensão e outros descontos', () => {
  // 6.000 com 2 dependentes: deduções 641,51 + 379,18; base 4.979,31; IR 460,58 − 179,75 = 280,83
  let r = salarioLiquido({ bruto: 6000, dependentes: 2 }, t26);
  assert.equal(r.irrf.deducoes.valorDependentes, 379.18);
  assert.equal(r.irrf.valor, 280.83);
  assert.equal(r.liquido, 5077.66);
  // 10.000 com pensão de 1.000 e outros descontos de 200: base 8.011,91; IR 1.294,55
  r = salarioLiquido({ bruto: 10000, pensao: 1000, outrosDescontos: 200 }, t26);
  assert.equal(r.irrf.valor, 1294.55);
  assert.equal(r.liquido, 10000 - 988.09 - 1294.55 - 1000 - 200);
});

test('salário líquido 2027 (provisório): mínimo e R$ 5.000', () => {
  assert.equal(salarioLiquido({ bruto: 1743 }, t27).liquido, 1612.27);
  // INSS 2027 prov. de 5.000: 130,725 + 104,3856 + 174,1716 + 90,4022 = 499,6844
  const r = salarioLiquido({ bruto: 5000 }, t27);
  assert.equal(r.inss.valor, 499.68);
  assert.equal(r.irrf.valor, 0);
  assert.equal(r.liquido, 4500.32);
});

test('bruto a partir do líquido: volta exatamente ao bruto original', () => {
  for (const bruto of [1621, 2500, 3000, 4999.99, 5000, 5250, 6000, 7350, 7351, 8475.55, 10000, 25000]) {
    const liquido = salarioLiquido({ bruto }, t26).liquido;
    const r = brutoParaLiquido({ liquido }, t26);
    // na faixa da redução do IR cada centavo de líquido corresponde a ~2 centavos de bruto: devolvemos o menor
    assert.ok(r.bruto <= bruto + 0.001 && bruto - r.bruto <= 0.031, `bruto ${bruto} -> ${r.bruto}`);
    assert.ok(r.detalhe.liquido >= liquido && r.detalhe.liquido - liquido <= 0.01);
  }
  assert.equal(brutoParaLiquido({ liquido: 4498.49 }, t26).bruto, 5000);
  const comDep = brutoParaLiquido({ liquido: 5077.66, dependentes: 2 }, t26);
  assert.equal(comDep.bruto, 6000);
  assert.equal(brutoParaLiquido({ liquido: 0 }, t26).bruto, 0);
});

test('líquido cresce sempre que o bruto cresce (sem degrau na redução do IR)', () => {
  let anterior = 0;
  for (let b = 1500; b <= 12000; b += 12.5) {
    const l = salarioLiquido({ bruto: b }, t26).liquido;
    assert.ok(l > anterior, `queda em ${b}`);
    anterior = l;
  }
});

test('custo para a empresa', () => {
  // 3.000: 13º 250 + férias 333,33 = base 3.583,33; FGTS 8% = 286,67; patronal 27,8% = 996,17
  const g = custoEmpresa(3000, t26, 'geral');
  assert.equal(g.fgts, 286.67);
  assert.equal(g.patronal, 996.17);
  assert.equal(g.total, 4866.17);
  const s = custoEmpresa(3000, t26, 'simples');
  assert.equal(s.patronal, 0);
  assert.equal(s.total, 3870);
});

test('13º salário', () => {
  // 6.000 o ano todo: 1ª 3.000; INSS 641,51; IR 385,10; 2ª 1.973,39
  let r = decimoTerceiro({ salario: 6000 }, t26);
  assert.equal(r.bruto, 6000);
  assert.equal(r.primeira, 3000);
  assert.equal(r.segunda, 1973.39);
  assert.equal(r.liquido, 4973.39);
  // proporcional: 3.000 com 7 meses = 1.750; INSS 121,575 + 129 × 9% (11,61) = 133,185 -> 133,19
  r = decimoTerceiro({ salario: 3000, meses: 7 }, t26);
  assert.equal(r.bruto, 1750);
  assert.equal(r.primeira, 875);
  assert.equal(r.inss.valor, 133.19);
  assert.equal(r.irrf.valor, 0);
  assert.equal(r.segunda, 741.81);
  // com média de variáveis
  assert.equal(decimoTerceiro({ salario: 2000, mediaVariaveis: 400 }, t26).bruto, 2400);
  assert.equal(decimoTerceiro({ salario: 2000, meses: 0 }, t26).bruto, 0);
});

test('férias', () => {
  // 3.000, 30 dias: 3.000 + 1.000; INSS 368,60; IR 0 (114,76 zerado pela redução)
  let r = ferias({ salario: 3000 }, t26);
  assert.equal(r.terco, 1000);
  assert.equal(r.inss.valor, 368.6);
  assert.equal(r.irrf.impostoAntesDaReducao, 114.76);
  assert.equal(r.irrf.valor, 0);
  assert.equal(r.liquido, 3631.4);
  // 20 dias + 10 de abono: 2.000 + 666,67 + 1.000 + 333,33; INSS só sobre 2.666,67 = 215,69
  r = ferias({ salario: 3000, dias: 20, abonoDias: 10 }, t26);
  assert.equal(r.valorFerias, 2000);
  assert.equal(r.terco, 666.67);
  assert.equal(r.abono, 1000);
  assert.equal(r.tercoAbono, 333.33);
  assert.equal(r.inss.valor, 215.69);
  assert.equal(r.liquido, 3784.31);
  // adiantamento do 13º entra sem desconto
  r = ferias({ salario: 3000, adiantar13: true }, t26);
  assert.equal(r.adiantamento13, 1500);
  assert.equal(r.liquido, 5131.4);
  // dias + abono nunca passam de 30
  r = ferias({ salario: 3000, dias: 30, abonoDias: 10 }, t26);
  assert.equal(r.dias, 20);
  // 9.000: férias 12.000; INSS teto 988,09; base 11.011,91; IR 2.119,55, sem redução
  r = ferias({ salario: 9000 }, t26);
  assert.equal(r.inss.valor, 988.09);
  assert.equal(r.irrf.valor, 2119.55);
});

test('visão anual do CLT', () => {
  const a = anualClt({ bruto: 3000 }, t26);
  // 11 × 2.751,40 + férias 3.631,40 + 13º 2.751,40
  assert.equal(a.liquidoAnual, 36648.2);
  assert.equal(a.brutoAnual, 40000);
  assert.equal(a.fgtsAnual, 3200);
});

test('INSS do empregado: acima do teto, a base e a soma das fatias param no teto', () => {
  const r = inssEmpregado(20000, t26);
  assert.equal(r.base, 20000);
  assert.equal(r.baseCalculo, 8475.55);
  assert.equal(r.acimaDoTeto, true);
  assert.equal(
    r.faixas.reduce((s, f) => s + f.fatia, 0),
    8475.55
  );
  assert.equal(r.valor, inssEmpregado(8475.55, t26).valor);
  assert.equal(inssEmpregado(8475.55, t26).acimaDoTeto, false);
});
