// "Salário líquido de R$ X" e a tabela de todos os valores.
import { arred, brl, brlCurto, num, pct, plural } from '../../calc/util.js';
import { brutoParaLiquido, custoEmpresa, salarioLiquido } from '../../calc/salario.js';
import { anualClt } from '../../calc/ferias.js';
import { esc, mostraSalarioLiquido, recibo, tabela } from '../../ui/render.js';
import { entradas, maisProximo, moldura, rot, rotCurto, seloDaTabela, VALORES_500, vizinhos } from './comum.js';
import { textoInss, textoIr } from './textos.js';

function caminhoSalario(e, t, anoVigente) {
  return t.ano === anoVigente ? `/salario-liquido/${e.slug}/` : `/salario-liquido/${t.ano}/${e.slug}/`;
}

function linhasComDependentes(e, t) {
  return [0, 1, 2, 3].map(d => {
    const x = salarioLiquido({ bruto: e.valor, dependentes: d }, t);
    return [
      d === 0 ? 'Sem dependentes' : `${d} ${plural(d, 'dependente', 'dependentes')}`,
      brl(x.inss.valor),
      brl(x.irrf.valor),
      brl(x.liquido),
    ];
  });
}

/** Salários vizinhos na lista, com a linha da própria página em destaque. */
function linhasVizinhas(site, e, i, lista, t) {
  return vizinhos(lista, i).map(x => {
    const y = salarioLiquido({ bruto: x.valor }, t);
    const nome = x.minimo ? `${brl(x.valor)} (mínimo)` : brl(x.valor);
    return {
      classe: x === e ? 'total' : '',
      celulas: [
        x === e ? nome : `<a href="${site.url(caminhoSalario(x, t, site.ctx.ano))}">${nome}</a>`,
        brl(y.inss.valor),
        brl(y.irrf.valor),
        brl(y.liquido),
        pct(y.aliquotaEfetiva, 2),
      ],
    };
  });
}

/** Quanto do próximo degrau de aumento chega ao bolso. */
function textoDegrau(e, prox, r, t) {
  if (!prox) return '';
  const y = salarioLiquido({ bruto: prox.valor }, t);
  const difB = prox.valor - e.valor;
  const difL = arred(y.liquido - r.liquido);
  return `<p>Repare no degrau: passar de ${brl(e.valor)} para ${brl(prox.valor)} são ${brl(difB)} a mais no bruto, mas ${brl(difL)} a mais no líquido. De cada real de aumento nessa faixa, cerca de ${pct(difL / difB, 0)} chega ao bolso.</p>`;
}

/** Seção "E em <outro ano>?", comparando a mesma conta nas duas tabelas. */
function blocoOutroAno(site, e, r, t, outro) {
  if (!outro) return '';
  const eo = e.minimo ? { ...e, valor: outro.salarioMinimo.mensal } : e;
  const ro = salarioLiquido({ bruto: eo.valor }, outro);
  const dif = arred(ro.liquido - r.liquido);
  const antes = outro.ano < t.ano;
  return `<section class="secao prosa"><h2>E em ${outro.ano}?</h2><p>${
    e.minimo
      ? `Em ${outro.ano} o salário mínimo ${antes ? 'era' : 'é'} de ${brl(eo.valor)}, com líquido de ${brl(ro.liquido)}.`
      : `Com a tabela de ${outro.ano}, os mesmos ${brl(e.valor)} brutos ${antes ? 'rendiam' : 'rendem'} ${brl(ro.liquido)} líquidos${dif === 0 ? ', o mesmo valor' : ` — ${brl(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'} por mês`}.`
  } ${
    e.minimo
      ? ''
      : dif === 0
        ? 'As faixas que atingem esse salário não mudaram entre os dois anos.'
        : `A diferença vem do INSS: a primeira faixa acompanha o salário mínimo, que ${antes ? 'subiu' : 'sobe'} de um ano para o outro, e isso muda quanto do salário cai na alíquota mais baixa.`
  }${outro.inss.provisorio || t.inss.provisorio ? ` A tabela do INSS de ${outro.inss.provisorio ? outro.ano : t.ano} ainda é provisória.` : ''} <a href="${site.url(caminhoSalario(eo, outro, site.ctx.ano))}">Ver a conta de ${outro.ano}</a>.</p></section>`;
}

function perguntasSalario(e, t, { r, anual, jornada, hora }) {
  const v = rot(e);
  return [
    {
      pergunta: `Quanto é o salário líquido de quem ganha ${v} em ${t.ano}?`,
      resposta: `${brl(r.liquido)} por mês, para quem não tem dependentes nem outros descontos: ${brl(e.valor)} de bruto menos ${brl(r.inss.valor)} de INSS${r.irrf.valor > 0 ? ` e ${brl(r.irrf.valor)} de Imposto de Renda` : ' (não há Imposto de Renda na fonte)'}.`,
    },
    {
      pergunta: `Quem ganha ${v} paga Imposto de Renda em ${t.ano}?`,
      resposta:
        r.irrf.valor > 0
          ? `Sim: ${brl(r.irrf.valor)} por mês na fonte, o equivalente a ${pct(r.irrf.aliquotaEfetiva, 2)} do salário bruto.${r.irrf.reducao.valor > 0 ? ` Esse valor já considera a redução de ${brl(r.irrf.reducao.valor)} da Lei 15.270/2025.` : ''}`
          : r.irrf.impostoAntesDaReducao > 0
            ? `Não. Pela tabela o imposto seria de ${brl(r.irrf.impostoAntesDaReducao)}, mas a Lei 15.270/2025 zera o IR na fonte de quem recebe até ${brl(t.irrf.reducao.limiteIsencao)} por mês.`
            : `Não. Depois do desconto simplificado ou das deduções, a base de cálculo fica abaixo de ${brl(t.irrf.faixas[0].ate)}, que é o limite de isenção da tabela mensal.`,
    },
    {
      pergunta: `Qual o desconto de INSS de quem ganha ${v}?`,
      resposta: `${brl(r.inss.valor)} por mês em ${t.ano}, o que corresponde a ${pct(r.inss.aliquotaEfetiva, 2)} do salário. O cálculo é progressivo: cada alíquota (de 7,5% a 14%) incide só sobre a parte do salário que cai na sua faixa.`,
    },
    {
      pergunta: `Quanto a empresa deposita de FGTS para um salário de ${v}?`,
      resposta: `${brl(r.fgts)} por mês (${pct(t.fgts.aliquota)} do bruto), além de ${pct(t.fgts.aliquota)} sobre o 13º e sobre o terço de férias: cerca de ${brl(anual.fgtsAnual)} por ano. O FGTS não é descontado do salário.`,
    },
    {
      pergunta: `Quanto vale a hora de trabalho de quem ganha ${v}?`,
      resposta: `${brl(hora)}, dividindo o salário por ${jornada.divisorMensal} (divisor da jornada de ${jornada.jornadaSemanal} horas semanais). Uma hora extra com 50% vale ${brl(hora * (1 + t.trabalho.adicionalHoraExtra))}.`,
    },
  ];
}

function corpoSalario(site, e, t, { r, anual, custoG, custoS, inverso, hora, vigente, comparacao }) {
  const depMuda = salarioLiquido({ bruto: e.valor, dependentes: 3 }, t).liquido !== r.liquido;
  const prov = t.inss.provisorio;
  const e500 = maisProximo(entradas(VALORES_500, t), e.valor);
  return `<section class="resultado" aria-label="Conta completa">${mostraSalarioLiquido(r, t)}</section>
<p class="mt"><a class="botao" href="${site.url('/salario-liquido/')}?bruto=${e.valor}&amp;ano=${t.ano}">Refazer com dependentes e outros descontos</a></p>
<section class="secao prosa"><h2>Como a conta é feita</h2>
<p>${textoInss(r.inss, t)}</p>
<p>${textoIr(r.irrf, t)}</p>
<p>No fim: ${brl(e.valor)} − ${brl(r.inss.valor)}${r.irrf.valor > 0 ? ` − ${brl(r.irrf.valor)}` : ''} = <strong>${brl(r.liquido)}</strong>. Vale-transporte, plano de saúde, pensão e outros descontos do seu holerite saem depois disso.</p>
${prov ? `<p><strong>Tabela provisória:</strong> ${esc(t.inss.notaProvisorio)}</p>` : ''}</section>
<section class="secao prosa"><h2>Com dependentes</h2>
${tabela(['Situação', 'INSS', 'IR na fonte', 'Líquido'], linhasComDependentes(e, t), { rotulo: 'Líquido conforme o número de dependentes' })}
<p>${depMuda ? `Cada dependente abate ${brl(t.irrf.deducaoDependente)} da base do Imposto de Renda. O INSS não muda.` : `Nesta faixa de salário os dependentes não alteram o líquido: o Imposto de Renda já é zero sem eles.`}</p></section>
<section class="secao prosa"><h2>Quanto isso dá no ano</h2>
${recibo('', [
  ['11 meses de salário líquido', brl(r.liquido * 11), { tipo: 'mais', detalhe: `${brl(r.liquido)} × 11` }],
  [
    'Férias de 30 dias com 1/3 (líquido)',
    brl(anual.ferias.liquido),
    { tipo: 'mais', detalhe: `bruto de ${brl(anual.ferias.bruto)}` },
  ],
  ['13º salário (líquido)', brl(anual.decimo.liquido), { tipo: 'mais' }],
  ['Total líquido no ano', brl(anual.liquidoAnual), { tipo: 'total' }],
  ['Média por mês', brl(anual.mediaMensalLiquida), { tipo: 'info' }],
])}
<p>Em 12 meses o bruto soma ${brl(anual.brutoAnual)} (12 salários, o 13º e o terço de férias). INSS e IR ficam com ${brl(anual.inssAnual + anual.irrfAnual)}, ou ${pct(anual.aliquotaEfetivaAnual, 2)} do total. Por dia, o salário equivale a ${brl(e.valor / 30)}; por hora, a ${brl(hora)}.</p></section>
<section class="secao prosa"><h2>FGTS e custo para a empresa</h2>
${recibo('', [
  ['Salário bruto', brl(e.valor), { tipo: 'info' }],
  ['FGTS do mês', brl(r.fgts), { tipo: 'info', detalhe: `${pct(t.fgts.aliquota)}, pago pela empresa` }],
  [
    'Custo mensal em empresa do Simples Nacional',
    brl(custoS.total),
    { tipo: 'info', detalhe: `${num(custoS.fator, 2)} × o salário` },
  ],
  [
    'Custo mensal em empresa fora do Simples',
    brl(custoG.total),
    { tipo: 'info', detalhe: `${num(custoG.fator, 2)} × o salário` },
  ],
])}
<p>O custo aproximado soma salário, FGTS e a reserva mensal para 13º e férias com 1/3. Fora do Simples entram ainda ${pct(custoG.aliquotaPatronal, 1)} de encargos sobre a folha (INSS patronal de ${pct(t.empregador.inssPatronal)}, seguro de acidente de ${pct(t.empregador.rat)} e ${pct(t.empregador.terceiros, 1)} de contribuições a terceiros). Não inclui vale-transporte, vale-refeição, plano de saúde nem provisão para rescisão.</p></section>
<section class="secao prosa"><h2>Comparação com salários próximos</h2>
${tabela(['Bruto', 'INSS', 'IR', 'Líquido', 'Descontos'], comparacao.vizinhos, { rotulo: 'Salários próximos' })}
${comparacao.degrau}
<p><a href="${site.url(vigente ? '/salario-liquido/tabela/' : `/salario-liquido/${t.ano}/`)}">Ver a tabela completa de salário líquido de ${t.ano}</a>.</p></section>
${comparacao.outroAno}
<section class="secao prosa"><h2>E para receber ${brl(e.valor)} líquidos?</h2>
<p>O caminho inverso: para sobrar ${brl(inverso.detalhe.liquido)} depois de INSS e IR, o salário bruto precisa ser de <strong>${brl(inverso.bruto)}</strong> em ${t.ano} (${brl(inverso.detalhe.inss.valor)} de INSS e ${brl(inverso.detalhe.irrf.valor)} de IR). Faça a conta para outro valor na <a href="${site.url('/salario-bruto/')}">calculadora de bruto a partir do líquido</a>.</p>
<p>Veja também: <a href="${site.url('/decimo-terceiro/' + e500.slug + '/')}">13º de quem ganha ${rotCurto(e500)}</a> · <a href="${site.url('/ferias/' + e500.slug + '/')}">férias de quem ganha ${rotCurto(e500)}</a> · <a href="${site.url('/rescisao/exemplos/')}">exemplos de rescisão</a>.</p></section>`;
}

export function paginaSalario(site, e, i, lista, t, outro) {
  const { ctx } = site;
  const vigente = t.ano === ctx.ano;
  const caminho = caminhoSalario(e, t, ctx.ano);
  const r = salarioLiquido({ bruto: e.valor }, t);
  const anual = anualClt({ bruto: e.valor }, t);
  const custoG = custoEmpresa(e.valor, t, 'geral');
  const custoS = custoEmpresa(e.valor, t, 'simples');
  const inverso = brutoParaLiquido({ liquido: e.valor }, t);
  const jornada =
    t.ano === ctx.ano
      ? ctx.jornada
      : { divisorMensal: t.trabalho.divisorMensal, jornadaSemanal: t.trabalho.jornadaSemanal };
  const hora = arred(e.valor / jornada.divisorMensal);
  const irFrase = r.irrf.valor > 0 ? `${brl(r.irrf.valor)} de Imposto de Renda` : 'sem Imposto de Renda na fonte';

  const h1 = e.minimo
    ? `Salário mínimo líquido em ${t.ano}: quanto sobra de ${brl(e.valor)}`
    : `Salário líquido de ${brlCurto(e.valor)} em ${t.ano}`;
  const lide = `Quem tem salário bruto de <strong>${brl(e.valor)}</strong> em ${t.ano} recebe <strong>${brl(r.liquido)}</strong> líquidos por mês, sem dependentes: ${brl(r.inss.valor)} de INSS e ${irFrase}. Os descontos obrigatórios levam ${pct(r.aliquotaEfetiva, 2)} do bruto.`;

  const corpo = corpoSalario(site, e, t, {
    r,
    anual,
    custoG,
    custoS,
    inverso,
    hora,
    vigente,
    comparacao: {
      vizinhos: linhasVizinhas(site, e, i, lista, t),
      degrau: textoDegrau(e, lista[i + 1], r, t),
      outroAno: blocoOutroAno(site, e, r, t, outro),
    },
  });
  return moldura(site, {
    t,
    caminho,
    selo: seloDaTabela(t),
    h1,
    lide,
    titulo: e.minimo
      ? `Salário mínimo líquido em ${t.ano}: ${brl(r.liquido)} de ${brl(e.valor)}`
      : `Salário líquido de ${brlCurto(e.valor)} em ${t.ano}: ${brl(r.liquido)}`,
    descricao: `Quem ganha ${brl(e.valor)} brutos em ${t.ano} recebe ${brl(r.liquido)} líquidos: ${brl(r.inss.valor)} de INSS e ${r.irrf.valor > 0 ? brl(r.irrf.valor) + ' de IR' : 'IR isento'}. Conta faixa por faixa, 13º, férias, FGTS e custo para a empresa.`,
    migalhas: [
      ['/salario-liquido/', 'Salário líquido'],
      ...(vigente ? [] : [[`/salario-liquido/${t.ano}/`, String(t.ano)]]),
      [caminho, e.minimo ? 'Salário mínimo' : brlCurto(e.valor)],
    ],
    corpo,
    faq: perguntasSalario(e, t, { r, anual, jornada, hora }),
    relacionadas: ['salario-liquido', 'salario-bruto', 'decimo-terceiro', 'ferias'],
  });
}

export function paginaTabelaSalario(site, lista, t) {
  const { ctx } = site;
  const vigente = t.ano === ctx.ano;
  const caminho = vigente ? '/salario-liquido/tabela/' : `/salario-liquido/${t.ano}/`;
  const linhas = lista.map(e => {
    const r = salarioLiquido({ bruto: e.valor }, t);
    return [
      `<a href="${site.url(caminhoSalario(e, t, ctx.ano))}">${e.minimo ? brl(e.valor) + ' (mínimo)' : brl(e.valor)}</a>`,
      brl(r.inss.valor),
      brl(r.irrf.valor),
      brl(r.liquido),
      pct(r.aliquotaEfetiva, 2),
    ];
  });
  const red = t.irrf.reducao;
  const outros = ctx.anos.filter(a => a !== t.ano);
  const corpo = `<section class="prosa larga">
<p>A tabela abaixo mostra o desconto de INSS, o Imposto de Renda na fonte e o salário líquido para ${lista.length} valores de salário bruto, do mínimo (${brl(t.salarioMinimo.mensal)}) até ${brl(lista[lista.length - 1].valor)}, sempre para quem não tem dependentes. Clique no valor para abrir a conta completa, com cada faixa.</p>
<p>Três marcos ajudam a ler os números de ${t.ano}: até ${brl(red.limiteIsencao)} de salário bruto o IR na fonte é zero; entre ${brl(red.limiteIsencao)} e ${brl(red.limiteParcial)} o imposto tem uma redução que diminui aos poucos; e acima de ${brl(t.inss.teto)} o INSS para de crescer, porque atinge o teto.</p>
${t.inss.provisorio ? `<div class="aviso" role="note"><strong>Tabela provisória de ${t.ano}.</strong> ${esc(t.inss.notaProvisorio)}</div>` : ''}
${tabela(['Salário bruto', 'INSS', 'IR na fonte', 'Salário líquido', 'Descontos'], linhas, { rotulo: `Salário líquido ${t.ano}`, legenda: `Salário líquido em ${t.ano}, sem dependentes` })}
<p>${outros.map(a => `<a href="${site.url(a === ctx.ano ? '/salario-liquido/tabela/' : `/salario-liquido/${a}/`)}">Ver a tabela de ${a}</a>`).join(' · ')}</p></section>`;
  return moldura(site, {
    t,
    caminho,
    selo: seloDaTabela(t),
    h1: `Tabela de salário líquido ${t.ano}: do mínimo a ${brlCurto(lista[lista.length - 1].valor)}`,
    lide: `Quanto sobra de cada salário bruto em ${t.ano}, depois de INSS e Imposto de Renda. Valores de ${brlCurto(100)} em ${brlCurto(100)} até ${brlCurto(15000)} e de ${brlCurto(500)} em ${brlCurto(500)} até ${brlCurto(30000)}.`,
    titulo: `Tabela de salário líquido ${t.ano}: bruto, INSS, IR e líquido`,
    descricao: `Tabela com o salário líquido de ${lista.length} valores em ${t.ano}: desconto de INSS, Imposto de Renda na fonte e quanto sobra, do salário mínimo a ${brlCurto(lista[lista.length - 1].valor)}.`,
    migalhas: [
      ['/salario-liquido/', 'Salário líquido'],
      [caminho, vigente ? 'Tabela por valor' : String(t.ano)],
    ],
    corpo,
    relacionadas: ['salario-liquido', 'salario-bruto', 'inss', 'irrf'],
  });
}
