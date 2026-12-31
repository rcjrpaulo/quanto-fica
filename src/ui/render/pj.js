// Telas de resultado de quem trabalha por conta própria: CLT x PJ e MEI.
import { brl, brlCurto, num, pct, plural } from '../../calc/util.js';
import { ATIVIDADES_MEI } from '../../calc/mei.js';
import { avisoProvisorio, erro, esc, nota, passo, recibo, tabela, topo } from './pecas.js';

function nomeEstrategia(c) {
  if (c.estrategia === 'fator-r')
    return `Pró-labore de ${brl(c.proLabore)} (28% do faturamento) para ficar no Anexo III`;
  if (c.estrategia === 'pro-labore-minimo') return `Pró-labore de um salário mínimo, no Anexo V`;
  if (c.estrategia === 'anexo-iii') return `Atividade do Anexo III, pró-labore de ${brl(c.proLabore)}`;
  return `Pró-labore informado de ${brl(c.proLabore)} → Anexo ${c.anexo}`;
}

/** Os dois recibos anuais lado a lado, com o lado vencedor marcado. */
function recibosCltPj(r, t) {
  const c = r.clt;
  const p = r.pj.melhor;
  return `<div class="lado-a-lado"><div class="${r.vencedor === 'clt' ? 'escolhido' : ''}">${recibo(
    'CLT — pacote de 12 meses',
    [
      [
        'Salário líquido de 11 meses',
        brl(c.liquidoMensal * 11),
        { tipo: 'mais', detalhe: `${brl(c.liquidoMensal)} por mês` },
      ],
      ['Férias líquidas com 1/3', brl(c.feriasLiquidas), { tipo: 'mais' }],
      ['13º líquido', brl(c.decimoLiquido), { tipo: 'mais' }],
      ['FGTS depositado', brl(c.fgtsAnual), { tipo: 'mais', detalhe: 'fica na Caixa' }],
      c.beneficiosAnuais > 0 && [
        'Benefícios',
        brl(c.beneficiosAnuais),
        { tipo: 'mais', detalhe: 'valor que você informou × 12' },
      ],
      ['Total no ano', brl(c.pacoteAnual), { tipo: 'total' }],
      ['Média por mês', brl(c.pacoteMensal), { tipo: 'total' }],
    ]
  )}</div><div class="${r.vencedor === 'pj' ? 'escolhido' : ''}">${recibo(
    `PJ no Simples (Anexo ${p.anexo}) — 12 meses`,
    [
      ['Faturamento', brl(p.rbt12), { tipo: 'mais', detalhe: `${brl(p.faturamento)} × ${p.mesesFaturados} meses` }],
      ['DAS do Simples', brl(p.dasAnual), { tipo: 'menos', detalhe: `${pct(p.simples.aliquotaEfetiva, 2)} efetivo` }],
      [
        'INSS do pró-labore',
        brl(p.inssProLabore * 12),
        { tipo: 'menos', detalhe: `${pct(t.simples.inssProLabore)} de ${brl(p.proLabore)}` },
      ],
      ['IR do pró-labore', brl(p.irrfProLabore * 12), { tipo: 'menos', detalhe: p.irrfProLabore > 0 ? '' : 'isento' }],
      [
        'Contador e outros custos',
        brl(p.custosFixosAnuais),
        { tipo: 'menos', detalhe: `${brl(p.contador + p.outrosCustos)} por mês` },
      ],
      p.impostoDividendos > 0 && [
        'IR sobre lucros acima de R$ 50 mil/mês',
        brl(p.impostoDividendos),
        { tipo: 'menos', detalhe: pct(t.irrf.dividendos.aliquota) },
      ],
      ['Sobra no ano', brl(p.liquidoAnual), { tipo: 'total' }],
      ['Média por mês', brl(p.liquidoMensal), { tipo: 'total' }],
    ]
  )}</div></div>`;
}

function notasDoSimples(r) {
  const p = r.pj.melhor;
  let corpo = nota(
    `Receita dos últimos 12 meses considerada: ${brl(p.rbt12)}. Alíquota nominal da ${p.simples.faixa}ª faixa do Anexo ${p.anexo}: ${pct(p.simples.aliquotaNominal)}, parcela a deduzir ${brl(p.simples.deduzir)}. Alíquota efetiva: ${pct(p.simples.aliquotaEfetiva, 2)}. Fator R (pró-labore ÷ receita): ${pct(p.fatorR, 1)}.`
  );
  if (r.pj.alternativas.length > 1) {
    corpo += tabela(
      ['Estratégia', 'DAS/mês', 'INSS + IR do pró-labore/mês', 'Sobra/mês'],
      r.pj.alternativas.map(a => ({
        classe: a === p ? 'total' : '',
        celulas: [nomeEstrategia(a), brl(a.dasMensal), brl(a.inssProLabore + a.irrfProLabore), brl(a.liquidoMensal)],
      })),
      { rotulo: 'Estratégias de pró-labore' }
    );
    corpo += nota('Com pró-labore automático, o site testa as duas estratégias e fica com a que sobra mais.');
  } else corpo += nota(nomeEstrategia(p) + '.');
  if (p.simples.foraDoLimite)
    corpo += nota(
      'Atenção: esse faturamento passa do limite do Simples Nacional. A conta acima não vale; a empresa teria de ir para Lucro Presumido ou Real.',
      'destaque'
    );
  return corpo;
}

const SIMPLIFICACOES_CLT_PJ = `<div class="aviso" role="note"><strong>O que esta comparação simplifica:</strong><ul>
<li>PJ aqui é empresa de um sócio no Simples Nacional, prestando serviços. MEI, Lucro Presumido e atividades do Anexo IV têm outra conta.</li>
<li>O lado CLT não inclui multa de 40% do FGTS, aviso prévio nem seguro-desemprego, que só existem numa demissão, nem benefícios que você não informou.</li>
<li>O PJ contribui para o INSS sobre o pró-labore; se ele for menor que o salário CLT, a aposentadoria e os auxílios também serão menores.</li>
<li>PJ não recebe quando não trabalha: férias, feriados prolongados, doença. Use o campo "meses faturados por ano" para simular.</li>
<li>Faturamento constante nos 12 meses, sem ISS retido diferente, sem estado ou município com regra própria.</li>
<li>Trabalhar como PJ com subordinação, horário e exclusividade pode ser vínculo de emprego disfarçado. Esta conta não avalia isso.</li></ul></div>`;

export function mostraCltPj(r, t) {
  if (r.clt.salario <= 0 || r.pj.melhor.faturamento <= 0)
    return erro('Informe o salário CLT e o faturamento mensal como PJ.');
  const c = r.clt;
  const p = r.pj.melhor;
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  const frase =
    r.vencedor === 'empate'
      ? 'As duas opções empatam'
      : r.vencedor === 'pj'
        ? `PJ rende ${brl(Math.abs(r.diferencaMensal))} a mais por mês`
        : `CLT rende ${brl(Math.abs(r.diferencaMensal))} a mais por mês`;
  h += topo(
    `CLT de ${brlCurto(c.salario)} × PJ de ${brlCurto(p.faturamento)} em ${t.ano}`,
    frase,
    `na média do ano, já contando 13º, férias, FGTS e benefícios do lado CLT`
  );
  h += recibosCltPj(r, t);
  h += nota(
    `<strong>Ponto de equilíbrio:</strong> para empatar com esse pacote CLT, o PJ precisaria faturar cerca de <strong>${brlCurto(r.faturamentoEquivalente)} por mês</strong> (${num(r.razaoEquivalente, 2)} vezes o salário bruto), com os mesmos custos informados.`,
    'destaque'
  );
  h += passo('Como o imposto do PJ foi calculado', brl(p.dasMensal) + ' de DAS/mês', notasDoSimples(r));
  return h + SIMPLIFICACOES_CLT_PJ;
}

export const NOMES_MES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function mostraMei(r, t) {
  const d = r.das;
  const l = r.limite;
  let h = avisoProvisorio(t, ['mei']);
  const temNovo = d.cbsIbs > 0;
  h += topo(
    `DAS do MEI em ${t.ano} · ${esc(ATIVIDADES_MEI[d.atividade])}${d.caminhoneiro ? ' · MEI Caminhoneiro' : ''}`,
    brl(temNovo ? d.totalComCbsIbs : d.total) + ' por mês',
    temNovo
      ? `${brl(d.total)} até a competência de ${NOMES_MES[d.mesInicioCbsIbs - 2]} · vence no dia 20 do mês seguinte`
      : `${brl(d.anual)} no ano · vence todo dia 20`
  );
  h += recibo('Composição do boleto', [
    [
      `INSS (${pct(d.aliquotaInss)} do salário mínimo de ${brl(t.salarioMinimo.mensal)})`,
      brl(d.inss),
      { tipo: 'mais' },
    ],
    d.icms > 0 && ['ICMS (comércio e indústria)', brl(d.icms), { tipo: 'mais', detalhe: 'valor fixo' }],
    d.iss > 0 && ['ISS (serviços)', brl(d.iss), { tipo: 'mais', detalhe: 'valor fixo' }],
    temNovo && [
      `CBS + IBS (a partir de ${NOMES_MES[d.mesInicioCbsIbs - 1]})`,
      brl(d.cbsIbs),
      { tipo: 'mais', detalhe: 'reforma tributária' },
    ],
    ['DAS mensal', brl(temNovo ? d.totalComCbsIbs : d.total), { tipo: 'total' }],
    ['Total em 12 meses', brl(d.anual), { tipo: 'info' }],
  ]);
  const situacoes = {
    dentro: `Você usou ${pct(l.usado, 1)} do limite. Ainda pode faturar ${brl(l.restante)} neste ano.`,
    'na-tolerancia': `Você passou do limite em ${brl(l.excesso)}, mas dentro da tolerância de ${pct(t.mei.tolerancia)}. Paga um DAS complementar sobre o excesso e deixa de ser MEI a partir de 1º de janeiro do ano seguinte.`,
    'acima-da-tolerancia': `Você passou do limite em mais de ${pct(t.mei.tolerancia)} (${brl(l.excesso)} de excesso). O desenquadramento é retroativo ao início do ano (ou à abertura), com imposto recalculado como microempresa. Procure um contador.`,
  };
  h += recibo('Limite de faturamento', [
    [
      l.meses === 12 ? 'Limite do ano' : `Limite proporcional (${l.meses} ${plural(l.meses, 'mês', 'meses')})`,
      brl(l.limite),
      {
        tipo: 'info',
        detalhe: l.meses === 12 ? `média de ${brl(l.limite / 12)} por mês` : `${brl(l.limiteMensal)} × ${l.meses}`,
      },
    ],
    [`Teto com a tolerância de ${pct(t.mei.tolerancia)}`, brl(l.limiteTolerancia), { tipo: 'info' }],
    l.faturado > 0 && ['Faturado até agora', brl(l.faturado), { tipo: 'info' }],
    l.faturado > 0 && ['Quanto ainda pode faturar', brl(l.restante), { tipo: 'total' }],
  ]);
  if (l.faturado > 0) h += nota(situacoes[l.situacao], l.situacao === 'dentro' ? '' : 'destaque');
  h += nota(
    'O DAS é devido todo mês, mesmo sem faturamento. Com ele em dia você mantém a cobertura do INSS (aposentadoria por idade, auxílio por incapacidade, salário-maternidade).'
  );
  return h;
}
