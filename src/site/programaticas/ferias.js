// "Férias de quem ganha R$ X" e a tabela de férias por salário.
import { arred, brl, brlCurto } from '../../calc/util.js';
import { salarioLiquido } from '../../calc/salario.js';
import { ferias } from '../../calc/ferias.js';
import { mostraFerias, recibo, tabela } from '../../ui/render.js';
import { moldura, paginaTabelaSimples, rot, rotCurto, seloDaTabela, vizinhos } from './comum.js';
import { textoInss, textoIr } from './textos.js';

function linhasPorDias(e, t) {
  return [30, 20, 15, 10].map(d => {
    const x = ferias({ salario: e.valor, dias: d }, t);
    return {
      classe: d === 30 ? 'total' : '',
      celulas: [`${d} dias`, brl(x.valorFerias), brl(x.terco), brl(x.inss.valor), brl(x.irrf.valor), brl(x.liquido)],
    };
  });
}

function linhasVizinhas(site, e, i, lista, t) {
  return vizinhos(lista, i).map(x => {
    const y = ferias({ salario: x.valor }, t);
    return {
      classe: x === e ? 'total' : '',
      celulas: [
        x === e ? brl(x.valor) : `<a href="${site.url('/ferias/' + x.slug + '/')}">${brl(x.valor)}</a>`,
        brl(y.bruto),
        brl(y.totalDescontos),
        brl(y.liquido),
      ],
    };
  });
}

function perguntasFerias(e, r, venda, t) {
  const v = rot(e);
  return [
    {
      pergunta: `Quanto recebe de férias quem ganha ${v} em ${t.ano}?`,
      resposta: `Tirando 30 dias: ${brl(r.valorFerias)} de férias mais ${brl(r.terco)} do terço constitucional, total bruto de ${brl(r.bruto)}. Com INSS de ${brl(r.inss.valor)}${r.irrf.valor > 0 ? ` e IR de ${brl(r.irrf.valor)}` : ''}, o líquido é de ${brl(r.liquido)}.`,
    },
    {
      pergunta: `Vale a pena vender 10 dias de férias ganhando ${v}?`,
      resposta: `Financeiramente, o recibo de férias sobe para ${brl(venda.liquido)} (20 dias de descanso + 10 vendidos), porque o abono de ${brl(venda.abono + venda.tercoAbono)} não tem INSS nem IR. Além disso você trabalha e recebe salário pelos 10 dias. O custo é descansar menos.`,
    },
    {
      pergunta: `Quando as férias são pagas?`,
      resposta: `Até 2 dias antes do início do descanso. Como é um adiantamento, no mês seguinte o salário vem menor: os dias de férias já foram pagos.`,
    },
    {
      pergunta: `O terço de férias tem desconto?`,
      resposta: `Sim. Nas férias tiradas, o terço entra na base do INSS e do IR junto com o valor das férias. Só o abono pecuniário (dias vendidos) e as férias indenizadas na rescisão são isentos.`,
    },
  ];
}

export function paginaFerias(site, e, i, lista, t) {
  const caminho = `/ferias/${e.slug}/`;
  const r = ferias({ salario: e.valor }, t);
  const venda = ferias({ salario: e.valor, dias: 20, abonoDias: 10 }, t);
  const com13 = ferias({ salario: e.valor, adiantar13: true }, t);
  const mensal = salarioLiquido({ bruto: e.valor }, t);
  const difVenda = arred(venda.liquido - r.liquido);
  const corpo = `<section class="resultado" aria-label="Conta completa">${mostraFerias(r, t)}</section>
<p class="mt"><a class="botao" href="${site.url('/ferias/')}?salario=${e.valor}&amp;ano=${t.ano}">Refazer com seus dados</a></p>
<section class="secao prosa"><h2>Como a conta é feita</h2>
<p>Férias de 30 dias valem um salário (${brl(r.valorFerias)}) mais um terço (${brl(r.terco)}): ${brl(r.tributavel)} brutos. É sobre esse total que saem os descontos.</p>
<p>${textoInss(r.inss, t, 'valor das férias')}</p>
<p>${textoIr(r.irrf, t, 'valor das férias')}</p>
<p>Líquido: ${brl(r.tributavel)} − ${brl(r.totalDescontos)} = <strong>${brl(r.liquido)}</strong>. Para comparar, o salário líquido de um mês normal é de ${brl(mensal.liquido)}: as férias rendem ${brl(r.liquido - mensal.liquido)} a mais, que é o terço depois dos descontos.</p></section>
<section class="secao prosa"><h2>Vendendo 10 dias (abono pecuniário)</h2>
${recibo('20 dias de descanso + 10 dias vendidos', [
  ['Férias (20 dias)', brl(venda.valorFerias), { tipo: 'mais' }],
  ['1/3 constitucional', brl(venda.terco), { tipo: 'mais' }],
  ['Abono pecuniário (10 dias)', brl(venda.abono), { tipo: 'mais', detalhe: 'isento' }],
  ['1/3 sobre o abono', brl(venda.tercoAbono), { tipo: 'mais', detalhe: 'isento' }],
  ['INSS', brl(venda.inss.valor), { tipo: 'menos', detalhe: `sobre ${brl(venda.tributavel)}` }],
  ['Imposto de Renda', brl(venda.irrf.valor), { tipo: 'menos' }],
  ['Líquido a receber', brl(venda.liquido), { tipo: 'total' }],
])}
<p>O recibo fica ${brl(difVenda)} maior que o das férias de 30 dias, porque os descontos incidem só sobre os 20 dias de descanso. E os 10 dias vendidos são trabalhados e pagos normalmente no salário do mês.</p></section>
<section class="secao prosa"><h2>Férias em períodos menores</h2>
<p>As férias podem ser divididas em até três períodos, se você concordar: um deles com pelo menos 14 dias e os outros com no mínimo 5 dias cada. Valor de cada período para salário de ${brl(e.valor)}:</p>
${tabela(['Período', 'Férias', '1/3', 'INSS', 'IR', 'Líquido'], linhasPorDias(e, t), { rotulo: 'Férias por número de dias' })}
<p>Em períodos menores que 30 dias, o INSS de verdade é calculado sobre tudo o que você recebe no mês (férias + dias trabalhados), então o desconto do recibo pode ser um pouco diferente do mostrado.</p></section>
<section class="secao prosa"><h2>Com adiantamento do 13º</h2>
<p>Quem pede à empresa em janeiro pode receber a primeira parcela do 13º junto com as férias. Com salário de ${brl(e.valor)}, isso soma ${brl(com13.adiantamento13)} sem desconto, e o recibo vai a <strong>${brl(com13.liquido)}</strong>. Em dezembro, a segunda parcela vem menor na mesma medida.</p></section>
<section class="secao prosa"><h2>Salários próximos</h2>
${tabela(['Salário', 'Férias + 1/3 (bruto)', 'Descontos', 'Líquido'], linhasVizinhas(site, e, i, lista, t), { rotulo: 'Férias de salários próximos' })}
<p><a href="${site.url('/ferias/tabela/')}">Ver as férias de todos os valores</a> · <a href="${site.url('/salario-liquido/' + (e.minimo ? 'salario-minimo' : e.slug) + '/')}">Salário líquido de ${rotCurto(e)}</a> · <a href="${site.url('/decimo-terceiro/' + e.slug + '/')}">13º de quem ganha ${rotCurto(e)}</a></p></section>`;
  return moldura(site, {
    t,
    caminho,
    selo: seloDaTabela(t),
    h1: e.minimo
      ? `Férias de quem ganha um salário mínimo em ${t.ano}`
      : `Férias de quem ganha ${brlCurto(e.valor)} em ${t.ano}`,
    lide: `Com salário de <strong>${brl(e.valor)}</strong>, 30 dias de férias rendem <strong>${brl(r.liquido)}</strong> líquidos em ${t.ano}: ${brl(r.valorFerias)} de férias, ${brl(r.terco)} de terço constitucional e ${brl(r.totalDescontos)} de descontos.`,
    titulo: `Férias de quem ganha ${e.minimo ? 'salário mínimo' : brlCurto(e.valor)} em ${t.ano}: valor líquido com 1/3`,
    descricao: `Valor das férias para salário de ${brl(e.valor)} em ${t.ano}: ${brl(r.liquido)} líquidos em 30 dias, ${brl(venda.liquido)} vendendo 10 dias. INSS, IR, terço e adiantamento do 13º explicados.`,
    migalhas: [
      ['/ferias/', 'Férias'],
      [caminho, e.minimo ? 'Salário mínimo' : brlCurto(e.valor)],
    ],
    corpo,
    faq: perguntasFerias(e, r, venda, t),
    relacionadas: ['ferias', 'decimo-terceiro', 'salario-liquido', 'rescisao'],
  });
}

export function paginaTabelaFerias(site, lista, t) {
  return paginaTabelaSimples(site, lista, t, {
    slug: 'ferias',
    nome: 'Férias',
    h1: `Tabela de férias ${t.ano} por faixa de salário`,
    lide: `Valor líquido de 30 dias de férias com o terço constitucional para ${lista.length} salários, com a tabela de ${t.ano}.`,
    titulo: `Tabela de férias ${t.ano}: valor líquido com 1/3 por salário`,
    descricao: `Tabela do valor das férias em ${t.ano} para ${lista.length} salários: férias + 1/3, INSS, IR e líquido de 30 dias, e o líquido vendendo 10 dias.`,
    intro: `<p>Valores para 30 dias de férias, sem dependentes. A última coluna mostra o recibo de quem tira 20 dias e vende 10 (abono pecuniário). Clique no salário para ver a conta completa.</p>`,
    cabecalhos: ['Salário', 'Férias + 1/3', 'INSS', 'IR', 'Líquido (30 dias)', 'Líquido vendendo 10 dias'],
    colunas: e => {
      const r = ferias({ salario: e.valor }, t);
      return [
        brl(r.bruto),
        brl(r.inss.valor),
        brl(r.irrf.valor),
        brl(r.liquido),
        brl(ferias({ salario: e.valor, dias: 20, abonoDias: 10 }, t).liquido),
      ];
    },
    relacionadas: ['ferias', 'decimo-terceiro', 'salario-liquido'],
  });
}
