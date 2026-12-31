import test from 'node:test';
import assert from 'node:assert/strict';
import { horaExtra, adicionalNoturno, valorHoraDia, divisorMensal } from '../src/calc/jornada.js';
import { fgtsMensal, fgtsAcumulado, saqueAniversario } from '../src/calc/fgts.js';
import { seguroDesemprego, parcelaSeguro, parcelasSeguro } from '../src/calc/seguro.js';
import { dasMei, limiteMei } from '../src/calc/mei.js';
import {
  jurosCompostos,
  financiamentoPrice,
  financiamentoSac,
  comparaFinanciamento,
  reajuste,
  taxaMensalDe,
} from '../src/calc/financas.js';
import { simplesNacional, cenarioPj, ladoPj, ladoClt, cltPj } from '../src/calc/cltpj.js';
import { t26, t27 } from './_tabelas.js';

test('hora extra: 50%, 100% e DSR pelos dois métodos', () => {
  // 2.200 ÷ 220 = R$ 10/h; 10 h a 50% = 150; 4 h a 100% = 80
  const e = { salario: 2200, divisor: 220, horas50: 10, horas100: 4, diasUteis: 25, diasDescanso: 5 };
  let r = horaExtra({ ...e, dsrMetodo: 'dias' }, t26);
  assert.equal(r.valorHora, 10);
  assert.equal(r.total50, 150);
  assert.equal(r.total100, 80);
  assert.equal(r.dsr, 46); // 230 ÷ 25 × 5
  assert.equal(r.total, 276);
  r = horaExtra({ ...e, dsrMetodo: 'sexto' }, t26);
  assert.equal(r.dsr, 38.33); // 230 ÷ 6
  // divisor 210 (jornada de 42 h): 2.100 ÷ 210 = 10
  assert.equal(horaExtra({ salario: 2100, horas50: 1 }, t27).valorHora, 10);
  assert.equal(horaExtra({ salario: 2100, horas50: 1 }, t27).dsrMetodo, 'sexto');
});

test('adicional noturno com hora reduzida', () => {
  // 70 h de relógio × 60/52,5 = 80 h; 80 × (10 × 20%) = 160
  const r = adicionalNoturno({ salario: 2200, divisor: 220, horasNoturnas: 70, dsrMetodo: 'sexto' }, t26);
  assert.equal(r.horasPagas, 80);
  assert.equal(r.adicional, 160);
  assert.equal(r.dsr, 26.67);
  assert.equal(
    adicionalNoturno({ salario: 2200, divisor: 220, horasNoturnas: 70, horaReduzida: false, dsrMetodo: 'sexto' }, t26)
      .adicional,
    140
  );
});

test('valor da hora e do dia', () => {
  assert.equal(divisorMensal(44, t26), 220);
  assert.equal(divisorMensal(42, t26), 210);
  assert.equal(divisorMensal(40, t26), 200);
  const r = valorHoraDia({ salario: 4200, horasSemana: 42, diasSemana: 5 }, t27);
  assert.equal(r.valorHora, 20);
  assert.equal(r.valorDia, 140);
  assert.equal(r.valorDiaTrabalhado, 168); // 8,4 h × 20
  assert.equal(r.valorHoraExtra50, 30);
});

test('FGTS: depósito, saldo acumulado e saque-aniversário', () => {
  assert.equal(fgtsMensal(3000, t26).valor, 240);
  assert.equal(fgtsMensal(1621, t26, true).valor, 32.42);
  // sem rendimento: 12 × 240 + (3.000 + 1.000) × 8% = 3.200
  const r = fgtsAcumulado({ salario: 3000, meses: 12, taxaAnual: 0 }, t26);
  assert.equal(r.saldo, 3200);
  assert.equal(r.multa40, 1280);
  assert.equal(r.multa20, 640);
  assert.ok(fgtsAcumulado({ salario: 3000, meses: 12 }, t26).saldo > 3200);
  // limites das faixas do saque-aniversário
  assert.equal(saqueAniversario(500, t26).valor, 250);
  assert.equal(saqueAniversario(1000, t26).valor, 450); // 40% + 50
  assert.equal(saqueAniversario(5000, t26).valor, 1650); // 30% + 150
  assert.equal(saqueAniversario(10000, t26).valor, 2650); // 20% + 650
  assert.equal(saqueAniversario(15000, t26).valor, 3400); // 15% + 1.150
  assert.equal(saqueAniversario(20000, t26).valor, 3900); // 10% + 1.900
  assert.equal(saqueAniversario(30000, t26).valor, 4400); // 5% + 2.900
});

test('seguro-desemprego 2026: valor da parcela nos limites de faixa', () => {
  assert.equal(parcelaSeguro(1621, t26).valor, 1621); // 80% daria 1.296,80: vale o mínimo
  assert.equal(parcelaSeguro(2026.25, t26).valor, 1621); // 80% = 1.621,00
  assert.equal(parcelaSeguro(2222.17, t26).calculado, 1777.74); // 2.222,17 × 0,8
  assert.equal(parcelaSeguro(2222.17, t26).valor, 1778); // arredonda para cima
  assert.equal(parcelaSeguro(2500, t26).calculado, 1916.66); // 277,83 × 0,5 + 1.777,74
  assert.equal(parcelaSeguro(2500, t26).valor, 1917);
  assert.equal(parcelaSeguro(3703.99, t26).calculado, 2518.65);
  assert.equal(parcelaSeguro(3704, t26).faixa, 3);
  assert.equal(parcelaSeguro(9000, t26).calculado, 2518.65);
  // o limite pertence à faixa de baixo; um centavo a mais já muda de faixa
  assert.deepEqual(
    [2222.17, 2222.18, 3703.99].map(m => parcelaSeguro(m, t26).faixa),
    [1, 2, 2]
  );
  assert.equal(parcelaSeguro(9000, t26).valor, 2519);
  assert.equal(parcelaSeguro(1000, t27).valor, 1743);
});

test('seguro-desemprego: número de parcelas por solicitação', () => {
  assert.equal(parcelasSeguro(11, 1, t26).temDireito, false);
  assert.equal(parcelasSeguro(12, 1, t26).parcelas, 4);
  assert.equal(parcelasSeguro(23, 1, t26).parcelas, 4);
  assert.equal(parcelasSeguro(24, 1, t26).parcelas, 5);
  assert.equal(parcelasSeguro(8, 2, t26).parcelas, 0);
  assert.equal(parcelasSeguro(9, 2, t26).parcelas, 3);
  assert.equal(parcelasSeguro(12, 2, t26).parcelas, 4);
  assert.equal(parcelasSeguro(5, 3, t26).parcelas, 0);
  assert.equal(parcelasSeguro(6, 3, t26).parcelas, 3);
  assert.equal(parcelasSeguro(24, 3, t26).parcelas, 5);
  const r = seguroDesemprego({ salarios: [3000, 3000, 3000], meses: 30, solicitacao: 1 }, t26);
  assert.equal(r.media, 3000);
  assert.equal(r.valor, 2167); // 388,915 + 1.777,74 = 2.166,66 -> 2.167
  assert.equal(r.total, 10835);
  assert.equal(seguroDesemprego({ salarios: [2000, 0, 3000], meses: 12, solicitacao: 1 }, t26).media, 2500);
});

test('MEI: DAS de 2026 e 2027 e limite de faturamento', () => {
  assert.equal(dasMei({ atividade: 'comercio' }, t26).total, 82.05);
  assert.equal(dasMei({ atividade: 'servicos' }, t26).total, 86.05);
  assert.equal(dasMei({ atividade: 'ambos' }, t26).total, 87.05);
  assert.equal(dasMei({ atividade: 'servicos', caminhoneiro: true }, t26).total, 199.52);
  assert.equal(dasMei({ atividade: 'servicos' }, t26).anual, 1032.6);
  const s27 = dasMei({ atividade: 'servicos' }, t27);
  assert.equal(s27.inss, 87.15);
  assert.equal(s27.total, 92.15);
  assert.equal(s27.totalComCbsIbs, 93.15);
  assert.equal(s27.anual, 1115.8); // 2 × 92,15 + 10 × 93,15
  assert.equal(dasMei({ atividade: 'comercio' }, t27).total, 88.15);
  // limite
  assert.equal(limiteMei({}, t26).limite, 81000);
  assert.equal(limiteMei({ mesAbertura: 7 }, t26).limite, 40500); // 6 × 6.750
  assert.equal(limiteMei({}, t27).limite, 110000);
  assert.equal(limiteMei({ mesAbertura: 12 }, t27).limite, 9166.67);
  assert.equal(limiteMei({ faturado: 90000 }, t26).situacao, 'na-tolerancia');
  assert.equal(limiteMei({ faturado: 97200 }, t26).situacao, 'na-tolerancia');
  assert.equal(limiteMei({ faturado: 97200.01 }, t26).situacao, 'acima-da-tolerancia');
  assert.equal(limiteMei({ faturado: 60000 }, t26).restante, 21000);
  assert.equal(limiteMei({ caminhoneiro: true }, t26).limite, 251600);
});

test('juros compostos', () => {
  // 1.000 × 1,01^12 = 1.126,83; aportes: 100 × 12,6825 = 1.268,25
  const r = jurosCompostos({ inicial: 1000, aporte: 100, taxa: 0.01, periodoTaxa: 'mes', meses: 12 });
  assert.equal(r.montante, 2395.08);
  assert.equal(r.investido, 2200);
  assert.equal(r.juros, 195.08);
  assert.equal(jurosCompostos({ inicial: 1000, aporte: 0, taxa: 0.12, periodoTaxa: 'ano', meses: 12 }).montante, 1120);
  assert.ok(Math.abs(taxaMensalDe(0.12, 'ano') - 0.00948879) < 1e-7);
  assert.equal(jurosCompostos({ inicial: 500, aporte: 100, taxa: 0, periodoTaxa: 'mes', meses: 10 }).montante, 1500);
});

test('financiamento Price x SAC', () => {
  const e = { valor: 100000, taxa: 0.01, periodoTaxa: 'mes', meses: 12 };
  const p = financiamentoPrice(e);
  assert.equal(p.primeira, 8884.88);
  assert.equal(p.linhas.at(-1).saldo, 0);
  assert.equal(p.linhas[0].juros, 1000);
  const s = financiamentoSac(e);
  assert.equal(s.primeira, 9333.33);
  assert.equal(s.ultima, 8416.67);
  assert.equal(s.totalJuros, 6500);
  assert.equal(s.linhas.at(-1).saldo, 0);
  const c = comparaFinanciamento(e);
  assert.ok(c.economiaSac > 0);
  assert.equal(financiamentoPrice({ valor: 1200, taxa: 0, meses: 12 }).primeira, 100);
});

test('reajuste salarial', () => {
  assert.equal(reajuste({ atual: 3000, percentual: 0.05 }).novo, 3150);
  const r = reajuste({ atual: 1621, novo: 1743 });
  assert.ok(Math.abs(r.percentual - 0.0752622) < 1e-6); // aumento do mínimo de 2026 para 2027
  assert.equal(r.diferenca, 122);
});

test('Simples Nacional: alíquota efetiva', () => {
  assert.equal(simplesNacional(180000, 'III', t26).aliquotaEfetiva, 0.06);
  // 240.000 no Anexo III: (240.000 × 11,2% − 9.360) ÷ 240.000 = 7,3%
  assert.ok(Math.abs(simplesNacional(240000, 'III', t26).aliquotaEfetiva - 0.073) < 1e-9);
  // 240.000 no Anexo V: (240.000 × 18% − 4.500) ÷ 240.000 = 16,125%
  assert.ok(Math.abs(simplesNacional(240000, 'V', t26).aliquotaEfetiva - 0.16125) < 1e-9);
  assert.equal(simplesNacional(5000000, 'III', t26).foraDoLimite, true);
  assert.equal(simplesNacional(4000000, 'III', t27).aliquotaNominal, 0.329);
});

test('CLT x PJ: cenários do lado PJ', () => {
  // 12.000/mês, fator R: pró-labore 3.360,01 (28%), Anexo III 6% -> DAS 720
  const pj = ladoPj({ faturamento: 12000, atividade: 'fator-r', contador: 350 }, t26);
  assert.equal(pj.melhor.estrategia, 'fator-r');
  assert.equal(pj.melhor.anexo, 'III');
  assert.equal(pj.melhor.dasMensal, 720);
  assert.equal(pj.melhor.inssProLabore, 369.6); // 11% de 3.360,01
  assert.equal(pj.alternativas.length, 2);
  assert.equal(pj.alternativas[1].anexo, 'V');
  assert.equal(pj.alternativas[1].dasMensal, 1860);
  // pró-labore informado baixo -> Anexo V
  assert.equal(ladoPj({ faturamento: 12000, atividade: 'fator-r', proLabore: 2000 }, t26).melhor.anexo, 'V');
  assert.equal(ladoPj({ faturamento: 12000, atividade: 'fator-r', proLabore: 3400 }, t26).melhor.anexo, 'III');
  // líquido anual: 12 × (3.360,01 − 369,60 − 0) + (144.000 − 8.640 − 40.320,12 − 4.200) = 126.724,80
  assert.equal(pj.melhor.liquidoAnual, 126724.8);
  // dividendos acima de 50 mil/mês: 10%
  const grande = cenarioPj({ faturamento: 100000, anexo: 'III', proLabore: 28000 }, t26);
  assert.ok(grande.impostoDividendos > 0);
  assert.equal(grande.impostoDividendos, Math.round(grande.lucroAnual * 0.1 * 100) / 100);
});

test('CLT x PJ: pacote CLT e ponto de equilíbrio', () => {
  const clt = ladoClt({ salario: 3000, beneficios: 500 }, t26);
  // 36.648,20 líquidos + 3.200 de FGTS + 6.000 de benefícios
  assert.equal(clt.pacoteAnual, 45848.2);
  const r = cltPj({ salario: 8000, beneficios: 1000, faturamento: 12000, atividade: 'fator-r', contador: 350 }, t26);
  assert.equal(r.vencedor, 'pj');
  assert.ok(r.faturamentoEquivalente > 8000 && r.faturamentoEquivalente < 12000);
  // no faturamento de equilíbrio o líquido PJ empata com o pacote CLT (tolerância de R$ 20/ano)
  const eq = ladoPj({ faturamento: r.faturamentoEquivalente, atividade: 'fator-r', contador: 350 }, t26).melhor
    .liquidoAnual;
  assert.ok(Math.abs(eq - r.clt.pacoteAnual) < 20, `${eq} x ${r.clt.pacoteAnual}`);
});
