// O que a pessoa lê em cada situação: formulário preenchido -> texto do resultado.
// Os números esperados foram feitos à mão com a tabela de 2026 (contas nos comentários).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CALCULADORAS, lerValores, resultadoHtml, valoresPadrao } from '../src/ui/calculadoras.js';
import { barra, blocoInss, blocoIrrf, mostraReajuste, recibo, tabela, topo } from '../src/ui/render.js';
import { leEndereco, valoresSeguros, valorSeguro } from '../src/ui/seguro.js';
import { inssEmpregado } from '../src/calc/inss.js';
import { irrfMensal } from '../src/calc/irrf.js';
import { semTags } from '../src/site/conteudo.js';
import { tabelas, t26, t27 } from './_tabelas.js';

const ctx = { t: t26, hoje: '2026-06-15', base: '/quanto-fica', tabelas };
/** Texto do resultado de uma calculadora com os campos informados (o resto fica no padrão). */
const le = (slug, cru = {}, t = t26) =>
  semTags(
    resultadoHtml(slug, { ...valoresPadrao(CALCULADORAS[slug], { ...ctx, t }), ...cru }, t, { ...ctx, t })
  ).replace(/&#39;/g, "'");
const tem = (texto, ...trechos) => trechos.forEach(x => assert.ok(texto.includes(x), `faltou "${x}" em:\n${texto}`));
const naoTem = (texto, ...trechos) =>
  trechos.forEach(x => assert.ok(!texto.includes(x), `sobrou "${x}" em:\n${texto}`));

test('campo obrigatório vazio: cada calculadora diz o que falta', () => {
  const casos = {
    'salario-liquido': [{ bruto: '' }, 'Informe o salário bruto'],
    'salario-bruto': [{ liquido: '' }, 'Informe o salário líquido'],
    'decimo-terceiro': [{ salario: '' }, 'Informe o salário bruto.'],
    ferias: [{ salario: '' }, 'Informe o salário bruto.'],
    rescisao: [{ admissao: '' }, 'Informe as datas de admissão e de saída.'],
    'hora-extra': [{ salario: '' }, 'Informe o salário bruto.'],
    'adicional-noturno': [{ salario: '' }, 'Informe o salário bruto.'],
    'valor-hora': [{ salario: '' }, 'Informe o salário bruto.'],
    fgts: [{ salario: '' }, 'Informe o salário bruto.'],
    'seguro-desemprego': [{ salario1: '', salario2: '', salario3: '' }, 'Informe pelo menos um dos últimos salários.'],
    inss: [{ base: '' }, 'Informe o salário bruto.'],
    irrf: [{ rendimento: '' }, 'Informe o rendimento bruto do mês.'],
    'clt-x-pj': [{ faturamento: '' }, 'Informe o salário CLT e o faturamento'],
    'juros-compostos': [{ prazo: '' }, 'Informe o prazo.'],
    'financiamento-price-sac': [{ valor: '' }, 'Informe o valor financiado.'],
    'reajuste-salarial': [{ atual: '' }, 'Informe o salário atual.'],
  };
  for (const [slug, [cru, esperado]] of Object.entries(casos)) tem(le(slug, cru), esperado);
});

test('salário líquido com pensão e outros descontos aparece linha por linha', () => {
  // 10.000: INSS 988,09; IR 1.294,55; pensão 1.000; outros 200 -> 6.517,36
  const x = le('salario-liquido', { bruto: '10000', pensao: '1000', outrosDescontos: '200' });
  tem(
    x,
    'Pensão alimentícia menos − R$ 1.000,00',
    'Outros descontos menos − R$ 200,00',
    'Salário líquido R$ 6.517,36',
    'Rendimento acima de R$ 7.350,00 não tem a redução',
    'passa do teto do INSS de 2026'
  );
});

test('IR com outras deduções e INSS informado', () => {
  // 10.000 − 988,09 − 500 = 8.511,91 × 27,5% − 908,73 = 1.432,05
  const x = le('irrf', { rendimento: '10000', inss: '988,09', outrasDeducoes: '500' });
  tem(x, 'Outras deduções menos − R$ 500,00', 'Base com deduções legais R$ 8.511,91', 'R$ 1.432,05');
  tem(le('irrf', { rendimento: '4000' }), 'isento com rendimento de R$ 4.000,00', 'fica zerado');
});

test('quando a regra do ano não aplica a redução, o texto diz isso em vez de citar o limite de renda', () => {
  const ir = irrfMensal({ rendimento: 5000, inss: 501.51, aplicarReducao: false }, t26);
  const x = semTags(blocoIrrf(ir, t26));
  tem(x, 'Neste cálculo a redução da Lei 15.270/2025 não foi aplicada.');
  naoTem(x, 'Rendimento acima de');
});

test('salário bruto: avisa quando não há líquido exatamente igual ao pedido', () => {
  // líquido pedido com fração de centavo: 1.000,004 não existe em dinheiro, o mais próximo que atende é 1.000,01
  tem(
    le('salario-bruto', { liquido: '1000,004' }),
    'o bruto mais próximo dá R$ 1.000,01 líquidos (diferença de R$ 0,01)'
  );
  naoTem(le('salario-bruto', { liquido: '1000,00' }), 'Por causa do arredondamento');
});

test('13º: meses zerados, média de variáveis e pensão', () => {
  tem(
    semTags(
      CALCULADORAS['decimo-terceiro'].mostrar(
        CALCULADORAS['decimo-terceiro'].calcular({ salario: 3000, meses: 0 }, t26),
        t26
      )
    ),
    'Informe quantos meses você trabalhou no ano'
  );
  // (2.000 + 400) = 2.400; INSS 121,575 + 779 × 9% = 191,69 (191,685); 2.400 − 191,69 − 300 = 1.908,31
  const x = le('decimo-terceiro', { salario: '2000', mediaVariaveis: '400', pensao: '300' });
  tem(
    x,
    'A base inclui R$ 400,00 de média',
    'Pensão alimentícia menos − R$ 300,00',
    'Total líquido das duas parcelas R$ 1.908,31'
  );
});

test('férias: vender 10 dias e pagar pensão', () => {
  // conta de salario.test.js: 3.784,31; menos 500 de pensão
  const x = le('ferias', { salario: '3000', dias: '20', abonoDias: '10', pensao: '500' });
  tem(
    x,
    '20 dias de descanso + 10 dias vendidos',
    'Abono pecuniário (10 dias vendidos) isento de INSS e IR R$ 1.000,00',
    '1/3 sobre o abono isento R$ 333,33',
    'Pensão alimentícia menos − R$ 500,00',
    'Líquido a receber R$ 3.284,31'
  );
});

test('rescisão: férias vencidas simples, em dobro e os dois períodos', () => {
  const e = { salario: '3000', admissao: '2020-01-01', saida: '2026-09-25', tipo: 'justa-causa', saldoFgts: '0' };
  tem(le('rescisao', { ...e, feriasVencidas: '1' }), 'Férias vencidas + 1/3 1 período de 30 dias R$ 4.000,00');
  const dobro = le('rescisao', { ...e, feriasVencidas: '1d' });
  tem(dobro, 'Férias vencidas em dobro + 1/3 1 período fora do prazo de concessão R$ 8.000,00');
  naoTem(dobro, 'Férias vencidas + 1/3');
  tem(
    le('rescisao', { ...e, feriasVencidas: '2' }),
    'R$ 4.000,00',
    'R$ 8.000,00',
    'não dá direito ao seguro-desemprego',
    'não liberado'
  );
});

test('rescisão: sem descontos e fim de contrato que libera o saque sem multa', () => {
  // salário de R$ 0,05: o INSS de 7,5% (0,00375) arredonda para zero
  tem(
    le('rescisao', {
      salario: '0,05',
      admissao: '2026-05-01',
      saida: '2026-05-30',
      tipo: 'fim-contrato',
      saldoFgts: '100',
    }),
    'Sem descontos R$ 0,00',
    'Você pode sacar (100% do saldo)'
  );
});

test('hora extra a 100% e DSR pelos dias do mês', () => {
  // 2.200 ÷ 220 = 10; 4 h × 20 = 80; DSR 80 ÷ 25 × 5 = 16
  const x = le('hora-extra', {
    salario: '2200',
    divisor: '220',
    horas50: '0',
    horas100: '4',
    dsrMetodo: 'dias',
    diasUteis: '25',
    diasDescanso: '5',
  });
  tem(x, '4,00 h com 100% R$ 20,00 por hora R$ 80,00', '÷ 25 dias úteis × 5 descansos R$ 16,00', 'R$ 96,00');
  naoTem(x, 'com 50%');
  // 70 h × 60/52,5 × 2,00 = 160; DSR 160 ÷ 25 × 5 = 32
  tem(
    le('adicional-noturno', { salario: '2200', divisor: '220', dsrMetodo: 'dias' }),
    '÷ 25 dias úteis × 5 descansos R$ 32,00',
    'R$ 192,00'
  );
  tem(le('adicional-noturno', { salario: '2200', divisor: '220', horaReduzida: false }), 'sem hora reduzida');
});

test('FGTS: saldo que já existia e trabalho só com saldo, sem salário', () => {
  tem(
    le('fgts', { salario: '3000', meses: '1', saldoInicial: '1000', taxaAnual: '0' }),
    'Em 1 mês',
    'Saldo que você já tinha R$ 1.000,00',
    'Saldo estimado R$ 1.240,00'
  );
  const x = le('fgts', { salario: '', saldoInicial: '1000', meses: '12', taxaAnual: '3' });
  tem(x, 'R$ 1.030,00');
  naoTem(x, 'por ano sobre 13º');
});

test('seguro-desemprego: explica a faixa usada, o piso, o teto e a falta de tempo', () => {
  const s = v => ({ salario1: v, salario2: v, salario3: v });
  tem(le('seguro-desemprego', s('1800')), 'vale o piso de R$ 1.621,00'); // 80% = 1.440
  tem(le('seguro-desemprego', s('2100')), 'Média de até R$ 2.222,17: R$ 2.100,00 × 0,8 = R$ 1.680,00');
  naoTem(le('seguro-desemprego', s('2100')), 'centavos arredondados');
  tem(
    le('seguro-desemprego', s('3000')),
    'Média entre R$ 2.222,18 e R$ 3.703,99',
    'centavos arredondados para cima R$ 2.167,00'
  );
  tem(le('seguro-desemprego', s('9000')), 'parcela fixa no teto de R$ 2.518,65');
  tem(
    le('seguro-desemprego', { meses: '5', solicitacao: '3' }),
    'pelo menos 6 meses trabalhados na 3ª solicitação ou seguintes; você informou 5'
  );
  tem(le('seguro-desemprego', { meses: '8', solicitacao: '2' }), 'pelo menos 9 meses trabalhados na 2ª solicitação;');
});

test('INSS por conta própria: cada plano explica a base', () => {
  const i = (plano, base) => le('inss', { plano, base });
  tem(i('individual-normal', '3000'), 'R$ 600,00', 'código de pagamento 1007');
  tem(i('individual-normal', '1000'), 'não pode ser menor que o salário mínimo', 'R$ 324,20');
  tem(i('facultativo-normal', '20000'), 'limitada ao teto do INSS', 'R$ 1.695,11');
  tem(i('facultativo-baixa-renda', '3000'), 'sempre o salário mínimo neste plano', 'R$ 81,05');
  const semCodigo = structuredClone(t26);
  delete semCodigo.inss.contribuinteIndividual.codigos;
  naoTem(le('inss', { plano: 'individual-pj', base: '4000' }, semCodigo), 'código de pagamento');
});

test('CLT x PJ: vencedor, estratégia, lucro alto e limite do Simples', () => {
  tem(le('clt-x-pj', { salario: '8000', faturamento: '5000' }), 'CLT rende');
  tem(
    le('clt-x-pj', { salario: '3000', faturamento: '12000', proLabore: '2000' }),
    'Pró-labore informado de R$ 2.000,00 → Anexo V'
  );
  // Anexo III com pró-labore mínimo: R$ 1.621,00
  tem(
    le('clt-x-pj', { faturamento: '10000', atividade: 'anexo-iii', beneficios: '' }),
    'Atividade do Anexo III, pró-labore de R$ 1.621,00'
  );
  tem(le('clt-x-pj', { faturamento: '100000' }), 'IR sobre lucros acima de R$ 50 mil/mês', '10%');
  tem(le('clt-x-pj', { faturamento: '62000' }), 'Pró-labore de um salário mínimo, no Anexo V'); // vence no Anexo V
  tem(le('clt-x-pj', { faturamento: '500000' }), 'passa do limite do Simples Nacional');
  // empate: benefícios que igualam os dois lados (conta em calculo-ramos.test.js), aqui pelo módulo que mostra
  const def = CALCULADORAS['clt-x-pj'];
  const r = def.calcular({ salario: 3000, beneficios: 70812.08 / 12, faturamento: 10000, atividade: 'anexo-iii' }, t26);
  tem(semTags(def.mostrar(r, t26)), 'As duas opções empatam');
});

test('MEI: caminhoneiro, ano de abertura e as três situações do limite', () => {
  tem(le('mei', { caminhoneiro: true }), 'MEI Caminhoneiro', 'R$ 199,52 por mês'); // 12% de 1.621 = 194,52 + 5 de ISS
  // aberto em dezembro: 1 × 6.750
  tem(
    le('mei', { mesAbertura: '12', faturado: '5000' }),
    'Limite proporcional (1 mês) R$ 6.750,00 × 1 R$ 6.750,00',
    'Ainda pode faturar R$ 1.750,00'
  );
  tem(le('mei', { faturado: '90000' }), 'passou do limite em R$ 9.000,00, mas dentro da tolerância de 20%');
  tem(le('mei', { faturado: '100000' }), 'mais de 20% (R$ 19.000,00 de excesso)');
  // 2027 congelado: 87,15 + 5 = 92,15; com R$ 1,00 de CBS + IBS a partir de março, 93,15
  tem(
    le('mei', {}, t27),
    'R$ 93,15 por mês',
    'R$ 92,15 até a competência de fevereiro',
    'CBS + IBS (a partir de março)'
  );
});

test('juros com prazo em meses e reajuste pelos dois caminhos', () => {
  // 1.000 a 1% ao mês por 2 meses, sem aporte: 1.020,10
  tem(
    le('juros-compostos', {
      inicial: '1000',
      aporte: '0',
      taxa: '1',
      periodoTaxa: 'mes',
      prazo: '2',
      unidadePrazo: 'meses',
    }),
    'em 2 meses',
    'R$ 1.020,10'
  );
  tem(
    le('reajuste-salarial', { atual: '3000', novo: '3300' }),
    'Percentual de aumento 10,00%',
    'R$ 3.300,00 ÷ R$ 3.000,00 − 1'
  );
  tem(le('reajuste-salarial', { atual: '3000', percentual: '-10' }), 'Novo salário R$ 2.700,00', '(−R$ 300,00)');
  naoTem(semTags(mostraReajuste({ modo: 'valor', atual: 100, novo: 110, diferenca: 10, percentual: 0.1 })), 'No bolso');
  naoTem(
    semTags(
      mostraReajuste({
        modo: 'valor',
        atual: 100,
        novo: 110,
        diferenca: 10,
        percentual: 0.1,
        liquidoAtual: 0,
        liquidoNovo: 10,
      })
    ),
    'Infinity',
    'NaN'
  );
});

test('peças: topo sem subtítulo, linha sem tipo, tabela sem rótulo, barra vazia e bases zeradas', () => {
  assert.ok(!topo('a', 'b').includes('res-sub'));
  assert.match(recibo('', [['a', '1']]), /<tr class="info">/);
  assert.match(tabela(['x'], [['1']]), /aria-label="Tabela"/);
  assert.match(tabela(['x'], [['1']], { legenda: 'Legenda' }), /aria-label="Legenda"/);
  assert.equal(barra([{ rotulo: 'a', valor: 0, classe: 'x' }]), '');
  assert.equal(semTags(blocoInss(inssEmpregado(0, t26), t26)), 'Sem base para INSS.');
  assert.equal(semTags(blocoIrrf(irrfMensal({ rendimento: 0 }, t26), t26)), 'Sem base para Imposto de Renda.');
});

test('entrada: sem valores, tipo de campo desconhecido e leitura que falha viram vazio', () => {
  const def = {
    campos: [
      { nome: 'a', tipo: 'dinheiro' },
      { nome: 'b', tipo: 'texto-livre' },
      { nome: 'c', tipo: 'select', opcoes: [{ valor: '1' }] },
    ],
  };
  assert.deepEqual(lerValores(def, undefined), { a: '', b: '', c: '1' });
  assert.equal(lerValores(def, { b: '<script>' }).b, '');
  const falha = nome => {
    if (nome === 'a') throw new Error('leitura bloqueada');
    return '1';
  };
  assert.deepEqual({ ...valoresSeguros(def, falha) }, { c: '1' });
  assert.deepEqual({ ...leEndereco(Object.create(null), def) }, {}, 'endereço que não dá para ler');
  assert.equal(valorSeguro({ nome: 'x', tipo: 'select' }, '1'), undefined, 'seleção sem opções declaradas');
});
