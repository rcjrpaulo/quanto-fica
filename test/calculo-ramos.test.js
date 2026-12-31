// Ramos de cálculo menos comuns. Todos os valores esperados foram feitos à mão, a partir da regra e da tabela
// de 2026 (publicada) ou da cópia congelada de 2027 (ver _tabelas.js); a conta está em cada comentário.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arred, num, brl, brlCurto, pct, parseNumero, naoNeg } from '../src/calc/util.js';
import { lerData, iso, formataData, anosCompletos, mesesCompletos, hojeBrasil } from '../src/calc/datas.js';
import { avisosProvisorios, jornadaVigente } from '../src/calc/tabelas.js';
import { inssContribuinte, inssEmpregado } from '../src/calc/inss.js';
import { irrfMensal, impostoPelaTabela, reducaoMensal } from '../src/calc/irrf.js';
import { salarioLiquido, brutoParaLiquido, custoEmpresa } from '../src/calc/salario.js';
import { decimoTerceiro } from '../src/calc/decimo.js';
import { ferias, anualClt } from '../src/calc/ferias.js';
import { horaExtra, adicionalNoturno, valorHoraDia, dsr } from '../src/calc/jornada.js';
import { fgtsAcumulado, saqueAniversario } from '../src/calc/fgts.js';
import { seguroDesemprego, parcelaSeguro, parcelasSeguro } from '../src/calc/seguro.js';
import { dasMei, limiteMei } from '../src/calc/mei.js';
import { jurosCompostos, financiamentoPrice, reajuste } from '../src/calc/financas.js';
import { simplesNacional, cenarioPj, ladoPj, cltPj } from '../src/calc/cltpj.js';
import { rescisao, avosDecimo, avosFerias, avisosPermitidos } from '../src/calc/rescisao.js';
import { t26, t27 } from './_tabelas.js';

/** Tabela com partes trocadas, para as regras que dependem do que a tabela do ano traz. */
const com = (t, trocas) => ({
  ...t,
  ...Object.fromEntries(Object.entries(trocas).map(([k, v]) => [k, { ...t[k], ...v }])),
});
const valor = (r, chave) => ([...r.verbas, ...r.descontos].find(v => v.chave === chave) || { valor: 0 }).valor;

test('números: entrada inválida vira zero ou NaN, nunca um valor inventado', () => {
  assert.equal(arred(NaN), 0);
  assert.equal(arred(Infinity), 0);
  assert.equal(num(undefined), '0,00');
  assert.equal(num(-1234.5), '-1.234,50');
  assert.equal(num(1234.6, 0), '1.235');
  assert.equal(brl('x'), 'R$\u00a00,00');
  assert.equal(brlCurto(undefined), 'R$\u00a00');
  assert.equal(pct(null), '0%');
  assert.equal(parseNumero(12.5), 12.5);
  assert.ok(Number.isNaN(parseNumero(Infinity)));
  assert.ok(Number.isNaN(parseNumero(null)));
  assert.equal(parseNumero('-3,5'), -3.5);
  assert.equal(naoNeg(-10), 0);
});

test('datas: vazias, inexistentes e já convertidas', () => {
  const d = new Date(Date.UTC(2026, 0, 5));
  assert.equal(lerData(d), d);
  assert.equal(lerData(undefined), null);
  assert.equal(formataData('31/12/2026'), '');
  assert.equal(anosCompletos(lerData('2026-07-01'), lerData('2025-01-01')), 0);
  assert.equal(mesesCompletos(lerData('2026-07-01'), lerData('2026-01-01')), 0);
});

test('hoje: a data é a de Brasília, não a do servidor', t => {
  // 1h da manhã de 1º de janeiro em Londres ainda é 22h de 31 de dezembro em Brasília
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-01T01:00:00Z') });
  assert.equal(hojeBrasil(), '2026-12-31');
  assert.equal(hojeBrasil('2026-05-01'), '2026-05-01');
});

test('avisos de tabela provisória: seção sem nota e sem lista', () => {
  assert.deepEqual(avisosProvisorios({ inss: { provisorio: true } }, ['inss', 'naoExiste']), [
    { secao: 'inss', nota: '' },
  ]);
  assert.deepEqual(avisosProvisorios(t27, undefined), []);
});

test('jornada: transição sem regra própria de DSR mantém a do ano; sem transição, vale a do ano todo', () => {
  const t = com(t26, { trabalho: { transicao: { aPartirDe: '2026-12-16', jornadaSemanal: 42, divisorMensal: 210 } } });
  assert.deepEqual(jornadaVigente(t, '2026-12-20'), { jornadaSemanal: 42, divisorMensal: 210, dsrMetodo: 'dias' });
  assert.equal(jornadaVigente(com(t26, { trabalho: { transicao: null } }), '2026-12-20').divisorMensal, 220);
});

test('INSS por conta própria: planos do facultativo, plano desconhecido e tabela sem códigos', () => {
  // 11% de 1.621,00 = 178,31
  const s = inssContribuinte(5000, 'facultativo-simplificado', t26);
  assert.deepEqual([s.valor, s.observacao, s.codigo], [178.31, 'sobre-o-minimo', '1473']);
  // 20% de 1.621,00 = 324,20
  const abaixo = inssContribuinte(100, 'facultativo-normal', t26);
  assert.deepEqual([abaixo.valor, abaixo.observacao], [324.2, 'abaixo-do-minimo']);
  assert.throws(() => inssContribuinte(1000, 'outro', t26), /desconhecido: outro/);
  const ci = { ...t26.inss.contribuinteIndividual, codigos: undefined };
  assert.equal(
    inssContribuinte(3000, 'individual-normal', com(t26, { inss: { contribuinteIndividual: ci } })).codigo,
    ''
  );
  assert.equal(inssEmpregado(0, t26).aliquotaEfetiva, 0);
});

test('IR: dedução maior que a base zera o imposto; ano sem a lei de redução cobra o imposto cheio', () => {
  // base 6.000 − 607,20 = 5.392,80 × 27,5% − 908,73 = 574,29
  const semLei = com(t26, { irrf: { reducao: undefined } });
  assert.equal(irrfMensal({ rendimento: 6000 }, semLei).valor, 574.29);
  assert.deepEqual(reducaoMensal(4000, 100, semLei), { valor: 0, tipo: 'nenhuma', teorica: 0 });
  assert.equal(irrfMensal({ rendimento: 6000, aplicarReducao: false }, t26).valor, 574.29);
  // sem desconto simplificado e sem deduções: 6.000 × 27,5% − 908,73 = 741,27; redução 179,75
  const legal = irrfMensal({ rendimento: 6000, permitirSimplificado: false }, t26);
  assert.deepEqual([legal.metodo, legal.impostoAntesDaReducao, legal.valor], ['legal', 741.27, 561.52]);
  assert.equal(irrfMensal({ rendimento: 6000, pensao: 9000 }, t26).valor, 0);
  assert.equal(irrfMensal({ rendimento: 0 }, t26).aliquotaEfetiva, 0);
  // outras deduções: 10.000 − 988,09 − 500 = 8.511,91 × 27,5% − 908,73 = 1.432,05
  assert.equal(irrfMensal({ rendimento: 10000, inss: 988.09, outrasDeducoes: 500 }, t26).valor, 1432.05);
});

test('IR: tabela cuja última faixa tem limite usa essa faixa também acima dele', () => {
  const faixas = t26.irrf.faixas.map(f => ({ ...f, ate: f.ate ?? 9000 }));
  const r = impostoPelaTabela(10000, com(t26, { irrf: { faixas } }));
  assert.deepEqual([r.faixa, r.valor], [5, 1841.27]); // 10.000 × 27,5% − 908,73
});

test('salário líquido e custo com salário zero não dividem por zero', () => {
  assert.equal(salarioLiquido({}, t26).aliquotaEfetiva, 0);
  assert.equal(custoEmpresa(0, t26).fator, 0);
  assert.equal(anualClt({}, t26).aliquotaEfetivaAnual, 0);
  // regime padrão é o geral: 3.583,33 de base × 27,8% = 996,17
  assert.equal(custoEmpresa(3000, t26).patronal, 996.17);
});

test('bruto a partir do líquido: com descontos altos, a busca passa do dobro do líquido', () => {
  // líquido de 1.000 com 5.000 de outros descontos: precisa sobrar 6.000 depois de INSS e IR.
  // 8.000 − INSS 921,51 (411,1122 + 3.645,73 × 14%) = 7.078,49 de base; IR 7.078,49 × 27,5% − 908,73 = 1.037,85;
  // sobra 6.040,64: o bruto fica um pouco abaixo de 8.000, acima de 2 × 1.000 + 1.000
  const r = brutoParaLiquido({ liquido: 1000, outrosDescontos: 5000 }, t26);
  assert.ok(r.bruto > 7900 && r.bruto < 8000, `bruto ${r.bruto}`);
  assert.ok(Math.abs(r.detalhe.liquido - 1000) <= 0.01);
});

test('13º e férias: regras do ano que não permitem simplificado nem redução', () => {
  const t = com(t26, {
    irrf: {
      regras: { simplificadoNo13: false, reducaoNo13: false, simplificadoNasFerias: false, reducaoNasFerias: false },
    },
  });
  // 13º de 5.000: base 5.000 − 501,51 = 4.498,49 × 22,5% − 675,49 = 336,67, sem redução
  assert.equal(decimoTerceiro({ salario: 5000 }, t).irrf.valor, 336.67);
  // férias de 3.000 + 1.000: base 4.000 − 368,60 = 3.631,40 × 15% − 394,16 = 150,55
  assert.equal(ferias({ salario: 3000 }, t).irrf.valor, 150.55);
  // rescisão com 13º de 5.000 (10/12 de 6.000): mesma conta, 336,67
  const r = rescisao(
    { salario: 6000, admissao: '2025-01-01', saida: '2026-10-31', tipo: 'pedido-demissao', saldoFgts: 0 },
    t
  );
  assert.equal(valor(r, 'decimo'), 5000);
  assert.equal(valor(r, 'ir13'), 336.67);
  // tabela sem a seção de regras: vale o padrão, com redução (5.000 fica isento)
  const semRegras = com(t26, { irrf: { regras: undefined } });
  assert.equal(decimoTerceiro({ salario: 5000 }, semRegras).irrf.valor, 0);
  assert.equal(ferias({ salario: 3000 }, semRegras).irrf.valor, 0);
  assert.equal(
    rescisao(
      { salario: 6000, admissao: '2025-01-01', saida: '2026-10-31', tipo: 'pedido-demissao', saldoFgts: 0 },
      semRegras
    ).ir13.valor,
    0
  );
});

test('13º e férias: campo em branco vale o ano inteiro ou os 30 dias; zero dias não paga férias', () => {
  assert.equal(decimoTerceiro({ salario: 3000, meses: '' }, t26).bruto, 3000);
  assert.equal(decimoTerceiro({ salario: 3000, meses: null }, t26).bruto, 3000);
  assert.equal(ferias({ salario: 3000, dias: '' }, t26).dias, 30);
  assert.equal(ferias({ salario: 3000, dias: null }, t26).dias, 30);
  assert.equal(ferias({ salario: 3000, dias: 0 }, t26).bruto, 0);
  assert.equal(ferias({ salario: 3000, dias: 45 }, t26).dias, 30);
});

test('hora extra: percentual da convenção, DSR sem dias úteis e método da tabela', () => {
  // 2.200 ÷ 220 = 10; com 70% = 17 por hora; 10 h = 170
  const r = horaExtra({ salario: 2200, horas50: 10, percentual50: 0.7, diasUteis: 25, diasDescanso: 5 }, t26);
  assert.deepEqual([r.divisor, r.total50, r.dsrMetodo, r.dsr], [220, 170, 'dias', 34]); // 170 ÷ 25 × 5
  assert.equal(horaExtra({ salario: 2200, horas50: 10, percentual50: '' }, t26).total50, 150);
  assert.equal(horaExtra({ salario: 2200, horas50: 10, percentual50: null }, t26).total50, 150);
  assert.deepEqual(dsr(100, { dsrMetodo: 'dias', diasUteis: 0, diasDescanso: 5 }, t26), { metodo: 'dias', valor: 0 });
});

test('adicional noturno: percentual da convenção; em branco vale o da CLT', () => {
  // 10/h × 30% × 80 h pagas = 240; em branco, 20% = 160
  const e = { salario: 2200, divisor: 220, horasNoturnas: 70, dsrMetodo: 'sexto' };
  assert.equal(adicionalNoturno({ ...e, percentual: 0.3 }, t26).adicional, 240);
  assert.equal(adicionalNoturno({ ...e, percentual: '' }, t26).adicional, 160);
  assert.equal(adicionalNoturno({ ...e, percentual: null }, t26).adicional, 160);
});

test('valor da hora: sem jornada informada, usa a da tabela e 5 dias por semana', () => {
  // 44 h × 5 = 220; 4.400 ÷ 220 = 20; 44 ÷ 5 = 8,8 h por dia = 176
  const r = valorHoraDia({ salario: 4400 }, t26);
  assert.deepEqual([r.divisor, r.valorHora, r.horasPorDia, r.valorDiaTrabalhado], [220, 20, 8.8, 176]);
  assert.equal(
    valorHoraDia({ salario: 4400, horasSemana: 0.0001 }, t26).valorHora,
    0,
    'jornada que arredonda para zero não divide por zero'
  );
});

test('FGTS: taxa em branco, aprendiz e sem depósito de 13º e férias', () => {
  // 3% ao ano sobre 1.000 por 12 meses, sem depósitos: 1.030
  assert.equal(fgtsAcumulado({ salario: 0, saldoInicial: 1000, meses: 12, taxaAnual: '' }, t26).saldo, 1030);
  assert.equal(fgtsAcumulado({ salario: 0, saldoInicial: 1000, meses: 12, taxaAnual: null }, t26).saldo, 1030);
  // aprendiz: 2% de 1.500 = 30 por mês × 12 = 360, sem o extra anual
  const r = fgtsAcumulado({ salario: 1500, meses: 12, taxaAnual: 0, aprendiz: true, incluir13eFerias: false }, t26);
  assert.deepEqual([r.depositoMensal, r.extraAnual, r.saldo], [30, 0, 360]);
  // tabela em que a última faixa tem limite: acima dele vale a última (5% + 2.900)
  const faixas = t26.fgts.saqueAniversario.map(f => ({ ...f, ate: f.ate ?? 25000 }));
  assert.equal(saqueAniversario(30000, com(t26, { fgts: { saqueAniversario: faixas } })).valor, 4400);
});

test('seguro-desemprego: sem salários, solicitação fora da lista e tabela sem arredondamento', () => {
  const vazio = seguroDesemprego({}, t26);
  assert.deepEqual([vazio.media, vazio.solicitacao, vazio.temDireito, vazio.total], [0, 1, false, 0]);
  assert.equal(parcelasSeguro(12, 'x', t26).parcelas, 4); // vale a regra da 1ª solicitação
  assert.equal(parcelasSeguro(6, 9, t26).parcelas, 3); // acima da 3ª vale a regra da 3ª
  // 2.500: (2.500 − 2.222,17) × 0,5 + 1.777,74 = 1.916,655 -> 1.916,66, sem subir para 1.917
  assert.equal(parcelaSeguro(2500, com(t26, { seguroDesemprego: { arredondaParaCima: false } })).valor, 1916.66);
});

test('MEI: atividade desconhecida cai em serviços; mês e limite zerados não quebram', () => {
  assert.equal(dasMei({ atividade: 'x' }, t26).total, 86.05); // 81,05 + 5 de ISS
  assert.equal(limiteMei({ mesAbertura: 13 }, t26).limite, 81000);
  assert.equal(limiteMei({ faturado: 10 }, com(t26, { mei: { limiteAnual: 0 } })).usado, 0);
  // caminhoneiro aberto em outubro: 3 × 20.966,67 = 62.900,01
  assert.equal(limiteMei({ caminhoneiro: true, mesAbertura: 10 }, t26).limite, 62900.01);
});

test('financiamento: prazo vazio vira 1 mês; juros compostos param em 1.200 meses', () => {
  // 1.000 a 1% em 1 parcela: 1.010
  const p = financiamentoPrice({ valor: 1000, taxa: 0.01, periodoTaxa: 'mes' });
  assert.deepEqual([p.meses, p.primeira, p.totalPago], [1, 1010, 1010]);
  assert.equal(jurosCompostos({ inicial: 1, taxa: 0, meses: 5000 }).meses, 1200);
});

test('reajuste: campos vazios, redução e percentual sem salário atual', () => {
  assert.equal(reajuste({ atual: 3000 }).novo, 3000);
  assert.equal(reajuste({ atual: 3000, novo: '', percentual: -0.1 }).novo, 2700);
  assert.equal(reajuste({ atual: 3000, novo: null, percentual: 0.1 }).modo, 'valor');
  assert.equal(reajuste({ atual: 0, novo: 2000 }).percentual, 0);
});

test('Simples Nacional: anexo desconhecido, receita zero e acima da última faixa', () => {
  assert.throws(() => simplesNacional(1000, 'IX', t26), /Anexo desconhecido: IX/);
  assert.equal(simplesNacional(0, 'III', t26).aliquotaEfetiva, 0.06);
  // 6 milhões no Anexo III de 2026: (6.000.000 × 33% − 648.000) ÷ 6.000.000 = 22,2%
  const r = simplesNacional(6000000, 'III', t26);
  assert.equal(r.faixa, 6);
  assert.ok(Math.abs(r.aliquotaEfetiva - 0.222) < 1e-9);
});

test('PJ sempre no Anexo III: pró-labore mínimo automático ou o informado', () => {
  // 10.000/mês: DAS 6% = 600. Pró-labore 1.621: INSS 178,31, IR zero.
  // ano: 12 × (1.621 − 178,31) + (120.000 − 7.200 − 19.452 − 0) = 17.312,28 + 93.348 = 110.660,28
  const auto = ladoPj({ faturamento: 10000, atividade: 'anexo-iii' }, t26);
  assert.equal(auto.alternativas.length, 1);
  assert.equal(auto.proLaboreAutomatico, true);
  assert.deepEqual(
    [auto.melhor.estrategia, auto.melhor.dasMensal, auto.melhor.proLabore, auto.melhor.liquidoAnual],
    ['anexo-iii', 600, 1621, 110660.28]
  );
  // informado de 3.000: INSS 330; ano: 12 × 2.670 + (120.000 − 7.200 − 36.000) = 108.840
  const inf = ladoPj({ faturamento: 10000, atividade: 'anexo-iii', proLabore: 3000 }, t26);
  assert.deepEqual([inf.proLaboreAutomatico, inf.melhor.proLabore, inf.melhor.liquidoAnual], [false, 3000, 108840]);
});

test('PJ: faturamento zero, 11 meses faturados e quando o mínimo já atinge o fator R', () => {
  const zero = ladoPj({ faturamento: 0, atividade: 'fator-r', proLabore: 2000 }, t26);
  assert.deepEqual([zero.melhor.anexo, zero.melhor.fatorR], ['V', 0]);
  assert.equal(cenarioPj({ faturamento: 10000, mesesFaturados: 11, anexo: 'III' }, t26).dasAnual, 6600); // 110.000 × 6%
  // 28% de 5.000 = 1.400, menor que o mínimo: só há uma estratégia
  assert.equal(ladoPj({ faturamento: 5000, atividade: 'fator-r' }, t26).alternativas.length, 1);
});

test('PJ: em faturamento alto, o pró-labore mínimo no Anexo V sobra mais que o fator R', () => {
  // 62.000/mês = 744.000 no ano (4ª faixa)
  const pj = ladoPj({ faturamento: 62000, atividade: 'fator-r' }, t26);
  const [fator, minimo] = pj.alternativas;
  // fator R: DAS 744.000 × 16% − 35.640 = 83.400; pró-labore 17.360, INSS 932,31 (teto), IR 16.427,69 × 27,5% − 908,73 = 3.608,88
  // ano: 12 × 12.818,81 + (744.000 − 83.400 − 208.320) = 153.825,72 + 452.280 = 606.105,72
  assert.deepEqual([fator.dasAnual, fator.irrfProLabore, fator.liquidoAnual], [83400, 3608.88, 606105.72]);
  // mínimo: DAS 744.000 × 20,5% − 17.100 = 135.420; ano: 12 × 1.442,69 + (744.000 − 135.420 − 19.452) = 606.440,28
  assert.deepEqual([minimo.dasAnual, minimo.liquidoAnual], [135420, 606440.28]);
  assert.equal(pj.melhor.estrategia, 'pro-labore-minimo');
});

test('CLT x PJ: quem vence, empate e salário CLT zerado', () => {
  const clt = cltPj({ salario: 8000, beneficios: 1000, faturamento: 5000, atividade: 'fator-r' }, t26);
  assert.equal(clt.vencedor, 'clt');
  assert.ok(clt.diferencaMensal < 0);
  // empate: benefícios que completam exatamente a diferença. PJ de 10.000 no Anexo III sobra 110.660,28 (conta acima);
  // CLT de 3.000: 36.648,20 líquidos + 3.200 de FGTS = 39.848,20; faltam 70.812,08 ÷ 12 = 5.901,0067 por mês
  const empate = cltPj({ salario: 3000, beneficios: 70812.08 / 12, faturamento: 10000, atividade: 'anexo-iii' }, t26);
  assert.equal(empate.diferencaAnual, 0);
  assert.equal(empate.vencedor, 'empate');
  // sem salário, o pacote é só de benefícios altos: a busca do ponto de equilíbrio continua e a razão fica zero
  const semSalario = cltPj(
    { salario: 0, beneficios: 100, faturamento: 5000, atividade: 'fator-r', contador: 5000 },
    t26
  );
  assert.equal(semSalario.razaoEquivalente, 0);
  assert.ok(semSalario.faturamentoEquivalente > 5000, 'precisa cobrir os 5.000 do contador');
});

test('rescisão: tipo desconhecido vale sem justa causa; datas invertidas não geram avos', () => {
  const r = rescisao(
    { salario: 3000, admissao: '2023-03-10', saida: '2026-09-25', tipo: 'x', aviso: 'x', saldoFgts: 10000 },
    t26
  );
  assert.deepEqual([r.tipo, r.aviso, r.liquido], ['sem-justa-causa', 'indenizado', 11165.28]);
  assert.deepEqual(avisosPermitidos('x'), ['indenizado', 'trabalhado']);
  assert.equal(avosDecimo(lerData('2026-05-01'), lerData('2026-04-01'), t26), 0);
  assert.equal(avosFerias(lerData('2026-05-01'), lerData('2026-04-01'), t26).avos, 0);
});

test('rescisão: um dia trabalhado, admissão no ano da saída e alerta de férias', () => {
  // 1 dia: 3.000 ÷ 30 = 100; INSS 7,5% = 7,50
  const um = rescisao(
    { salario: 3000, admissao: '2026-05-10', saida: '2026-05-10', tipo: 'fim-contrato', saldoFgts: 0 },
    t26
  );
  assert.equal(um.diasSaldo, 1);
  assert.deepEqual([valor(um, 'saldo'), um.liquido], [100, 92.5]);
  const alerta = admissao =>
    rescisao({ salario: 3000, admissao, saida: '2026-09-25', tipo: 'justa-causa' }, t26).alertas[0];
  assert.match(alerta('2025-03-10'), /completou 1 período de férias/);
  assert.match(alerta('2023-03-10'), /completou 3 períodos de férias/);
});

test('rescisão: dois períodos vencidos simples e dois em dobro', () => {
  // simples: 2 × 3.000 × 4/3 = 8.000; dobro: 2 × 2 × 3.000 × 4/3 = 16.000
  const r = rescisao(
    {
      salario: 3000,
      admissao: '2020-01-01',
      saida: '2026-09-25',
      tipo: 'justa-causa',
      feriasVencidasSimples: 2,
      feriasVencidasDobro: 2,
      saldoFgts: '',
    },
    t26
  );
  assert.deepEqual([valor(r, 'feriasVencidas'), valor(r, 'feriasDobro')], [8000, 16000]);
  assert.equal(r.fgts.estimado, true);
  assert.equal(
    rescisao({ salario: 3000, admissao: '2020-01-01', saida: '2026-09-25', tipo: 'justa-causa', saldoFgts: null }, t26)
      .fgts.estimado,
    true
  );
  assert.equal(iso(lerData('2026-09-25')), '2026-09-25');
});

test('rescisão de 2027 com a cópia congelada: mínimo de R$ 1.743', () => {
  // 30 dias de saldo = 1.743; INSS 7,5% = 130,73 (130,725); 13º 6/12 = 871,50, INSS 65,36 (65,3625)
  const r = rescisao(
    {
      salario: 1743,
      admissao: '2026-07-01',
      saida: '2027-06-30',
      tipo: 'pedido-demissao',
      aviso: 'trabalhado',
      saldoFgts: 0,
    },
    t27
  );
  assert.deepEqual(
    [valor(r, 'saldo'), valor(r, 'inssSaldo'), valor(r, 'decimo'), valor(r, 'inss13')],
    [1743, 130.73, 871.5, 65.36]
  );
  assert.equal(r.liquido, 2418.41); // 2.614,50 − 196,09
});
