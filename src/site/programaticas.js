// Páginas geradas por valor: "salário líquido de R$ X", "13º de quem ganha R$ X", "férias de quem ganha R$ X"
// e "rescisão de quem ganha R$ X com N anos". Cada uma traz a conta completa daquele caso.
import { brl, brlCurto, pct, num, plural, arred } from '../calc/util.js';
import { salarioLiquido, brutoParaLiquido, custoEmpresa } from '../calc/salario.js';
import { decimoTerceiro } from '../calc/decimo.js';
import { ferias, anualClt } from '../calc/ferias.js';
import { rescisao, TIPOS_RESCISAO } from '../calc/rescisao.js';
import { seguroDesemprego } from '../calc/seguro.js';
import { formataData } from '../calc/datas.js';
import { esc, tabela, recibo, mostraSalarioLiquido, mostraDecimo, mostraFerias, mostraRescisao } from '../ui/render.js';
import { AVISO_ESTIMATIVA, faqLd, faqHtml, fontesHtml, cartoesCalculadoras } from './layout.js';
import { contaPalavras } from './conteudo.js';

const faixa = (de, ate, passo) => Array.from({ length: Math.floor((ate - de) / passo) + 1 }, (_, i) => de + i * passo);
export const VALORES_SALARIO = [...faixa(1800, 15000, 100), ...faixa(15500, 30000, 500)];
export const VALORES_500 = faixa(2000, 30000, 500);
export const GRADE_RESCISAO = {
  salarios: [2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000, 10000],
  anos: [1, 2, 3, 5, 10],
};

const junta = itens => itens.slice(0, -1).join('; ') + '; e ' + itens[itens.length - 1];
const entradas = (valores, t) => [
  { slug: 'salario-minimo', valor: t.salarioMinimo.mensal, minimo: true },
  ...valores.map(v => ({ slug: String(v), valor: v, minimo: false })),
];
const rot = e => (e.minimo ? 'um salário mínimo' : brlCurto(e.valor));
const rotCurto = e => (e.minimo ? `salário mínimo (${brl(e.valor)})` : brlCurto(e.valor));
const vizinhos = (lista, i, n = 2) => lista.slice(Math.max(0, i - n), i + n + 1);
const maisProximo = (lista, valor) =>
  lista.reduce((a, b) => (Math.abs(b.valor - valor) < Math.abs(a.valor - valor) ? b : a));

function redireciona(site, de, para) {
  return {
    caminho: de,
    redireciona: true,
    foraDoSitemap: true,
    html: `<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8">${site.metasSeguranca}<title>Redirecionando…</title><link rel="canonical" href="${site.abs(para)}"><meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0; url=${site.url(para)}"></head><body><p>Esta página mudou para <a href="${site.url(para)}">${site.abs(para)}</a>.</p></body></html>\n`,
  };
}

function moldura(site, o) {
  const corpo = `<div class="abre"><span class="selo-ano">${o.selo}</span><h1>${o.h1}</h1><p class="lide">${o.lide}</p></div>
${o.corpo}
<p class="estimativa">${AVISO_ESTIMATIVA}</p>
${site.anuncio('programatica')}
${faqHtml(o.faq)}
<section class="secao"><h2>Faça a conta com os seus dados</h2>${cartoesCalculadoras(site, o.relacionadas)}</section>
${fontesHtml(o.t, o.fontes || ['salarioMinimo', 'inss', 'irrf'])}`;
  return {
    caminho: o.caminho,
    palavras: contaPalavras(corpo),
    html: site.pagina({
      caminho: o.caminho,
      titulo: o.titulo,
      descricao: o.descricao,
      migalhas: o.migalhas,
      corpo,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: o.titulo,
          url: site.abs(o.caminho),
          description: o.descricao,
          inLanguage: 'pt-BR',
          isPartOf: { '@type': 'WebSite', name: site.cfg.nome, url: site.abs('/') },
        },
        faqLd(o.faq),
      ].filter(Boolean),
    }),
  };
}

// ---------- textos explicativos ----------

function textoInss(inss, t, oQue = 'salário') {
  const f = inss.faixas;
  const partes = f.map((x, i) =>
    i === 0
      ? `os primeiros ${brl(x.fatia)} pagam ${pct(x.aliquota)} (${brl(x.valor)})`
      : `os ${brl(x.fatia)} seguintes pagam ${pct(x.aliquota)} (${brl(x.valor)})`
  );
  let s =
    f.length === 1
      ? `O ${oQue} inteiro cai na primeira faixa do INSS, de ${pct(f[0].aliquota)}: o desconto é de <strong>${brl(inss.valor)}</strong>.`
      : `O INSS é progressivo, cobrado por fatias: ${junta(partes)}. Somando, o desconto é de <strong>${brl(inss.valor)}</strong>, uma alíquota efetiva de ${pct(inss.aliquotaEfetiva, 2)} — e não os ${pct(f[f.length - 1].aliquota)} da última faixa aplicados sobre tudo.`;
  if (inss.acimaDoTeto)
    s += ` Como o valor passa do teto de ${brl(t.inss.teto)}, o que excede o teto não paga INSS: ${brl(inss.valor)} é o desconto máximo de ${t.ano}.`;
  return s;
}

function textoIr(ir, t, oQue = 'salário') {
  const red = t.irrf.reducao;
  const isenta = t.irrf.faixas[0].ate;
  const caminho =
    ir.metodo === 'simplificado'
      ? `o desconto simplificado de ${brl(ir.descontoSimplificado)}, que aqui vale mais que as deduções legais (${brl(ir.deducoes.total)})`
      : `as deduções legais (${brl(ir.deducoes.total)} de INSS), que aqui valem mais que o desconto simplificado de ${brl(ir.descontoSimplificado)}`;
  if (ir.impostoAntesDaReducao === 0) {
    return `Não há Imposto de Renda na fonte. A empresa aplica ${caminho}, e a base de cálculo fica em ${brl(ir.base)}, dentro da faixa isenta da tabela mensal (até ${brl(isenta)}).`;
  }
  let s = `Para o Imposto de Renda, a empresa aplica ${caminho}. A base de cálculo fica em ${brl(ir.base)}, na faixa de ${pct(ir.aliquota)}: ${brl(ir.base)} × ${pct(ir.aliquota)} − ${brl(ir.deduzir)} = ${brl(ir.impostoAntesDaReducao)}.`;
  if (ir.reducao.tipo === 'total') {
    s += ` Só que, desde janeiro de 2026, a Lei 15.270/2025 zera o IR na fonte de quem tem rendimento tributável de até ${brl(red.limiteIsencao)} no mês. O imposto de ${brl(ir.impostoAntesDaReducao)} é totalmente abatido e o desconto final é <strong>${brl(0)}</strong>.`;
  } else if (ir.reducao.tipo === 'parcial' && ir.reducao.valor > 0) {
    s += ` Como o ${oQue} está entre ${brl(red.limiteIsencao)} e ${brl(red.limiteParcial)}, entra a redução parcial da Lei 15.270/2025: ${brl(red.constante)} − (${num(red.coeficiente, 6)} × ${brl(ir.rendimento)}) = ${brl(ir.reducao.teorica)}. O IR final é ${brl(ir.impostoAntesDaReducao)} − ${brl(ir.reducao.valor)} = <strong>${brl(ir.valor)}</strong>. Quanto mais perto de ${brl(red.limiteParcial)}, menor a redução.`;
  } else {
    s += ` Acima de ${brl(red.limiteParcial)} não existe a redução da Lei 15.270/2025, então vale o imposto cheio da tabela: <strong>${brl(ir.valor)}</strong>. Mesmo na faixa de ${pct(ir.aliquota)}, o IR leva ${pct(ir.aliquotaEfetiva, 2)} do bruto, porque a alíquota só incide sobre a base depois das deduções e a parcela a deduzir desconta as faixas mais baixas.`;
  }
  return s;
}

// ---------- salário líquido de R$ X ----------

function caminhoSalario(e, t, anoVigente) {
  return t.ano === anoVigente ? `/salario-liquido/${e.slug}/` : `/salario-liquido/${t.ano}/${e.slug}/`;
}

function paginaSalario(site, e, i, lista, t, outro) {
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
  const v = rot(e);
  const prov = t.inss.provisorio;
  const irFrase = r.irrf.valor > 0 ? `${brl(r.irrf.valor)} de Imposto de Renda` : 'sem Imposto de Renda na fonte';

  const h1 = e.minimo
    ? `Salário mínimo líquido em ${t.ano}: quanto sobra de ${brl(e.valor)}`
    : `Salário líquido de ${brlCurto(e.valor)} em ${t.ano}`;
  const lide = `Quem tem salário bruto de <strong>${brl(e.valor)}</strong> em ${t.ano} recebe <strong>${brl(r.liquido)}</strong> líquidos por mês, sem dependentes: ${brl(r.inss.valor)} de INSS e ${irFrase}. Os descontos obrigatórios levam ${pct(r.aliquotaEfetiva, 2)} do bruto.`;

  const comDep = [0, 1, 2, 3].map(d => {
    const x = salarioLiquido({ bruto: e.valor, dependentes: d }, t);
    return [
      d === 0 ? 'Sem dependentes' : `${d} ${plural(d, 'dependente', 'dependentes')}`,
      brl(x.inss.valor),
      brl(x.irrf.valor),
      brl(x.liquido),
    ];
  });
  const depMuda = salarioLiquido({ bruto: e.valor, dependentes: 3 }, t).liquido !== r.liquido;

  const viz = vizinhos(lista, i).map(x => {
    const y = salarioLiquido({ bruto: x.valor }, t);
    const nome = x.minimo ? `${brl(x.valor)} (mínimo)` : brl(x.valor);
    return {
      classe: x === e ? 'total' : '',
      celulas: [
        x === e ? nome : `<a href="${site.url(caminhoSalario(x, t, ctx.ano))}">${nome}</a>`,
        brl(y.inss.valor),
        brl(y.irrf.valor),
        brl(y.liquido),
        pct(y.aliquotaEfetiva, 2),
      ],
    };
  });
  const prox = lista[i + 1];
  let ganhoMarginal = '';
  if (prox) {
    const y = salarioLiquido({ bruto: prox.valor }, t);
    const difB = prox.valor - e.valor;
    const difL = arred(y.liquido - r.liquido);
    ganhoMarginal = `<p>Repare no degrau: passar de ${brl(e.valor)} para ${brl(prox.valor)} são ${brl(difB)} a mais no bruto, mas ${brl(difL)} a mais no líquido. De cada real de aumento nessa faixa, cerca de ${pct(difL / difB, 0)} chega ao bolso.</p>`;
  }

  let blocoOutro = '';
  if (outro) {
    const eo = e.minimo ? { ...e, valor: outro.salarioMinimo.mensal } : e;
    const ro = salarioLiquido({ bruto: eo.valor }, outro);
    const dif = arred(ro.liquido - r.liquido);
    const antes = outro.ano < t.ano;
    blocoOutro = `<section class="secao prosa"><h2>E em ${outro.ano}?</h2><p>${
      e.minimo
        ? `Em ${outro.ano} o salário mínimo ${antes ? 'era' : 'é'} de ${brl(eo.valor)}, com líquido de ${brl(ro.liquido)}.`
        : `Com a tabela de ${outro.ano}, os mesmos ${brl(e.valor)} brutos ${antes ? 'rendiam' : 'rendem'} ${brl(ro.liquido)} líquidos${dif === 0 ? ', o mesmo valor' : ` — ${brl(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'} por mês`}.`
    } ${
      e.minimo
        ? ''
        : dif === 0
          ? 'As faixas que atingem esse salário não mudaram entre os dois anos.'
          : `A diferença vem do INSS: a primeira faixa acompanha o salário mínimo, que ${antes ? 'subiu' : 'sobe'} de um ano para o outro, e isso muda quanto do salário cai na alíquota mais baixa.`
    }${outro.inss.provisorio || prov ? ` A tabela do INSS de ${outro.inss.provisorio ? outro.ano : t.ano} ainda é provisória.` : ''} <a href="${site.url(caminhoSalario(eo, outro, ctx.ano))}">Ver a conta de ${outro.ano}</a>.</p></section>`;
  }

  const e500 = maisProximo(entradas(VALORES_500, t), e.valor);
  const faq = [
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

  const corpo = `<section class="resultado" aria-label="Conta completa">${mostraSalarioLiquido(r, t)}</section>
<p class="mt"><a class="botao" href="${site.url('/salario-liquido/')}?bruto=${e.valor}&amp;ano=${t.ano}">Refazer com dependentes e outros descontos</a></p>
<section class="secao prosa"><h2>Como a conta é feita</h2>
<p>${textoInss(r.inss, t)}</p>
<p>${textoIr(r.irrf, t)}</p>
<p>No fim: ${brl(e.valor)} − ${brl(r.inss.valor)}${r.irrf.valor > 0 ? ` − ${brl(r.irrf.valor)}` : ''} = <strong>${brl(r.liquido)}</strong>. Vale-transporte, plano de saúde, pensão e outros descontos do seu holerite saem depois disso.</p>
${prov ? `<p><strong>Tabela provisória:</strong> ${esc(t.inss.notaProvisorio)}</p>` : ''}</section>
<section class="secao prosa"><h2>Com dependentes</h2>
${tabela(['Situação', 'INSS', 'IR na fonte', 'Líquido'], comDep, { rotulo: 'Líquido conforme o número de dependentes' })}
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
${tabela(['Bruto', 'INSS', 'IR', 'Líquido', 'Descontos'], viz, { rotulo: 'Salários próximos' })}
${ganhoMarginal}
<p><a href="${site.url(vigente ? '/salario-liquido/tabela/' : `/salario-liquido/${t.ano}/`)}">Ver a tabela completa de salário líquido de ${t.ano}</a>.</p></section>
${blocoOutro}
<section class="secao prosa"><h2>E para receber ${brl(e.valor)} líquidos?</h2>
<p>O caminho inverso: para sobrar ${brl(inverso.detalhe.liquido)} depois de INSS e IR, o salário bruto precisa ser de <strong>${brl(inverso.bruto)}</strong> em ${t.ano} (${brl(inverso.detalhe.inss.valor)} de INSS e ${brl(inverso.detalhe.irrf.valor)} de IR). Faça a conta para outro valor na <a href="${site.url('/salario-bruto/')}">calculadora de bruto a partir do líquido</a>.</p>
<p>Veja também: <a href="${site.url('/decimo-terceiro/' + e500.slug + '/')}">13º de quem ganha ${rotCurto(e500)}</a> · <a href="${site.url('/ferias/' + e500.slug + '/')}">férias de quem ganha ${rotCurto(e500)}</a> · <a href="${site.url('/rescisao/exemplos/')}">exemplos de rescisão</a>.</p></section>`;

  return moldura(site, {
    t,
    caminho,
    selo: `Tabela de ${t.ano}${prov ? ' · INSS provisório' : ''}`,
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
    faq,
    relacionadas: ['salario-liquido', 'salario-bruto', 'decimo-terceiro', 'ferias'],
  });
}

function paginaTabelaSalario(site, lista, t) {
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
    selo: `Tabela de ${t.ano}${t.inss.provisorio ? ' · INSS provisório' : ''}`,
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

// ---------- 13º de quem ganha R$ X ----------

function paginaDecimo(site, e, i, lista, t) {
  const caminho = `/decimo-terceiro/${e.slug}/`;
  const r = decimoTerceiro({ salario: e.valor }, t);
  const v = rot(e);
  const porMes = Array.from({ length: 12 }, (_, k) => {
    const x = decimoTerceiro({ salario: e.valor, meses: 12 - k }, t);
    return {
      classe: k === 0 ? 'total' : '',
      celulas: [
        `${12 - k} ${plural(12 - k, 'mês', 'meses')}`,
        brl(x.bruto),
        brl(x.primeira),
        brl(x.inss.valor),
        brl(x.irrf.valor),
        brl(x.segunda),
        brl(x.liquido),
      ],
    };
  });
  const dep = [0, 1, 2].map(d => {
    const x = decimoTerceiro({ salario: e.valor, dependentes: d }, t);
    return [
      d === 0 ? 'Sem dependentes' : `${d} ${plural(d, 'dependente', 'dependentes')}`,
      brl(x.irrf.valor),
      brl(x.segunda),
      brl(x.liquido),
    ];
  });
  const viz = vizinhos(lista, i).map(x => {
    const y = decimoTerceiro({ salario: x.valor }, t);
    return {
      classe: x === e ? 'total' : '',
      celulas: [
        x === e ? brl(x.valor) : `<a href="${site.url('/decimo-terceiro/' + x.slug + '/')}">${brl(x.valor)}</a>`,
        brl(y.primeira),
        brl(y.segunda),
        brl(y.liquido),
      ],
    };
  });
  const mensal = salarioLiquido({ bruto: e.valor }, t);
  const faq = [
    {
      pergunta: `Qual o valor do 13º de quem ganha ${v} em ${t.ano}?`,
      resposta: `Trabalhando o ano inteiro, o 13º bruto é de ${brl(r.bruto)} e o líquido de ${brl(r.liquido)}: ${brl(r.primeira)} na 1ª parcela e ${brl(r.segunda)} na 2ª, já com os descontos de INSS (${brl(r.inss.valor)})${r.irrf.valor > 0 ? ` e IR (${brl(r.irrf.valor)})` : ''}.`,
    },
    {
      pergunta: `Quando o 13º é pago?`,
      resposta: `A 1ª parcela deve ser paga entre 1º de fevereiro e 30 de novembro; a 2ª, até 20 de dezembro. Quem pede em janeiro pode receber a 1ª parcela junto com as férias.`,
    },
    {
      pergunta: `Por que a 2ª parcela de quem ganha ${v} é menor que a primeira?`,
      resposta: `Porque todos os descontos caem na 2ª parcela. A 1ª é metade do bruto (${brl(r.primeira)}), sem desconto; na 2ª saem o INSS de ${brl(r.inss.valor)}${r.irrf.valor > 0 ? ` e o IR de ${brl(r.irrf.valor)}` : ''}, calculados sobre o 13º inteiro.`,
    },
    {
      pergunta: `Trabalhei só parte do ano. Quanto recebo?`,
      resposta: `O 13º é proporcional: 1/12 do salário para cada mês em que você trabalhou 15 dias ou mais. Com 6 meses, por exemplo, o bruto é de ${brl(decimoTerceiro({ salario: e.valor, meses: 6 }, t).bruto)}.`,
    },
  ];
  const corpo = `<section class="resultado" aria-label="Conta completa">${mostraDecimo(r, t)}</section>
<p class="mt"><a class="botao" href="${site.url('/decimo-terceiro/')}?salario=${e.valor}&amp;ano=${t.ano}">Refazer com seus dados</a></p>
<section class="secao prosa"><h2>Como a conta é feita</h2>
<p>O 13º de quem trabalhou os 12 meses é igual a um salário bruto: ${brl(r.bruto)}. A primeira parcela é metade disso, ${brl(r.primeira)}, paga sem nenhum desconto.</p>
<p>${textoInss(r.inss, t, '13º')}</p>
<p>${textoIr(r.irrf, t, '13º')}</p>
<p>A segunda parcela é o que falta: ${brl(r.bruto)} − ${brl(r.primeira)} − ${brl(r.inss.valor)}${r.irrf.valor > 0 ? ` − ${brl(r.irrf.valor)}` : ''} = <strong>${brl(r.segunda)}</strong>. Os descontos do 13º são calculados à parte do salário de dezembro, que continua com o líquido normal de ${brl(mensal.liquido)}.</p></section>
<section class="secao prosa"><h2>13º proporcional: quem não trabalhou o ano todo</h2>
<p>Cada mês com pelo menos 15 dias de trabalho vale 1/12. Veja o valor para cada quantidade de meses, com salário de ${brl(e.valor)}:</p>
${tabela(['Meses trabalhados', 'Bruto', '1ª parcela', 'INSS', 'IR', '2ª parcela', 'Líquido total'], porMes, { rotulo: '13º proporcional' })}</section>
<section class="secao prosa"><h2>Com dependentes</h2>
${tabela(['Situação', 'IR do 13º', '2ª parcela', 'Líquido total'], dep, { rotulo: '13º com dependentes' })}
<p>Horas extras, comissões e adicionais habituais entram no 13º pela média do ano. Se for o seu caso, informe a média na calculadora.</p></section>
<section class="secao prosa"><h2>Salários próximos</h2>
${tabela(['Salário', '1ª parcela', '2ª parcela', 'Líquido total'], viz, { rotulo: '13º de salários próximos' })}
<p><a href="${site.url('/decimo-terceiro/tabela/')}">Ver o 13º de todos os valores</a> · <a href="${site.url('/salario-liquido/' + (e.minimo ? 'salario-minimo' : e.slug) + '/')}">Salário líquido de ${rotCurto(e)}</a> · <a href="${site.url('/ferias/' + e.slug + '/')}">Férias de quem ganha ${rotCurto(e)}</a></p></section>`;
  return moldura(site, {
    t,
    caminho,
    selo: `Tabela de ${t.ano}${t.inss.provisorio ? ' · INSS provisório' : ''}`,
    h1: e.minimo
      ? `13º de quem ganha um salário mínimo em ${t.ano}`
      : `13º salário de quem ganha ${brlCurto(e.valor)} em ${t.ano}`,
    lide: `Com salário de <strong>${brl(e.valor)}</strong> e o ano inteiro trabalhado, o 13º líquido é de <strong>${brl(r.liquido)}</strong>: ${brl(r.primeira)} na primeira parcela (até 30 de novembro) e ${brl(r.segunda)} na segunda (até 20 de dezembro).`,
    titulo: `13º de quem ganha ${e.minimo ? 'salário mínimo' : brlCurto(e.valor)} em ${t.ano}: 1ª e 2ª parcelas`,
    descricao: `13º salário para quem ganha ${brl(e.valor)} em ${t.ano}: 1ª parcela de ${brl(r.primeira)}, 2ª de ${brl(r.segunda)}, descontos de INSS e IR explicados e tabela proporcional por meses trabalhados.`,
    migalhas: [
      ['/decimo-terceiro/', '13º salário'],
      [caminho, e.minimo ? 'Salário mínimo' : brlCurto(e.valor)],
    ],
    corpo,
    faq,
    relacionadas: ['decimo-terceiro', 'ferias', 'salario-liquido', 'rescisao'],
  });
}

// ---------- férias de quem ganha R$ X ----------

function paginaFerias(site, e, i, lista, t) {
  const caminho = `/ferias/${e.slug}/`;
  const r = ferias({ salario: e.valor }, t);
  const venda = ferias({ salario: e.valor, dias: 20, abonoDias: 10 }, t);
  const com13 = ferias({ salario: e.valor, adiantar13: true }, t);
  const v = rot(e);
  const porDias = [30, 20, 15, 10].map(d => {
    const x = ferias({ salario: e.valor, dias: d }, t);
    return {
      classe: d === 30 ? 'total' : '',
      celulas: [`${d} dias`, brl(x.valorFerias), brl(x.terco), brl(x.inss.valor), brl(x.irrf.valor), brl(x.liquido)],
    };
  });
  const viz = vizinhos(lista, i).map(x => {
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
  const mensal = salarioLiquido({ bruto: e.valor }, t);
  const difVenda = arred(venda.liquido - r.liquido);
  const faq = [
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
${tabela(['Período', 'Férias', '1/3', 'INSS', 'IR', 'Líquido'], porDias, { rotulo: 'Férias por número de dias' })}
<p>Em períodos menores que 30 dias, o INSS de verdade é calculado sobre tudo o que você recebe no mês (férias + dias trabalhados), então o desconto do recibo pode ser um pouco diferente do mostrado.</p></section>
<section class="secao prosa"><h2>Com adiantamento do 13º</h2>
<p>Quem pede à empresa em janeiro pode receber a primeira parcela do 13º junto com as férias. Com salário de ${brl(e.valor)}, isso soma ${brl(com13.adiantamento13)} sem desconto, e o recibo vai a <strong>${brl(com13.liquido)}</strong>. Em dezembro, a segunda parcela vem menor na mesma medida.</p></section>
<section class="secao prosa"><h2>Salários próximos</h2>
${tabela(['Salário', 'Férias + 1/3 (bruto)', 'Descontos', 'Líquido'], viz, { rotulo: 'Férias de salários próximos' })}
<p><a href="${site.url('/ferias/tabela/')}">Ver as férias de todos os valores</a> · <a href="${site.url('/salario-liquido/' + (e.minimo ? 'salario-minimo' : e.slug) + '/')}">Salário líquido de ${rotCurto(e)}</a> · <a href="${site.url('/decimo-terceiro/' + e.slug + '/')}">13º de quem ganha ${rotCurto(e)}</a></p></section>`;
  return moldura(site, {
    t,
    caminho,
    selo: `Tabela de ${t.ano}${t.inss.provisorio ? ' · INSS provisório' : ''}`,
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
    faq,
    relacionadas: ['ferias', 'decimo-terceiro', 'salario-liquido', 'rescisao'],
  });
}

function paginaTabelaSimples(site, lista, t, o) {
  const linhas = lista.map(e => [
    `<a href="${site.url(`/${o.slug}/${e.slug}/`)}">${e.minimo ? brl(e.valor) + ' (mínimo)' : brl(e.valor)}</a>`,
    ...o.colunas(e),
  ]);
  const caminho = `/${o.slug}/tabela/`;
  return moldura(site, {
    t,
    caminho,
    selo: `Tabela de ${t.ano}${t.inss.provisorio ? ' · INSS provisório' : ''}`,
    h1: o.h1,
    lide: o.lide,
    titulo: o.titulo,
    descricao: o.descricao,
    migalhas: [
      [`/${o.slug}/`, o.nome],
      [caminho, 'Tabela por salário'],
    ],
    corpo: `<section class="prosa larga">${o.intro}${tabela(o.cabecalhos, linhas, { rotulo: o.titulo })}</section>`,
    relacionadas: o.relacionadas,
  });
}

// ---------- rescisão de quem ganha R$ X com N anos ----------

function cenarioRescisao(e, anos, t, tipo, aviso) {
  return rescisao(
    {
      salario: e.valor,
      admissao: `${t.ano - anos}-07-01`,
      saida: `${t.ano}-06-30`,
      tipo,
      aviso,
      feriasVencidasSimples: 1,
    },
    t
  );
}

const slugRescisao = (e, anos) =>
  `${e.minimo ? 'salario-minimo' : e.valor + '-reais'}-${anos}-${anos === 1 ? 'ano' : 'anos'}`;

function paginaRescisao(site, e, anos, lista, t) {
  const caminho = `/rescisao/${slugRescisao(e, anos)}/`;
  const r = cenarioRescisao(e, anos, t, 'sem-justa-causa', 'indenizado');
  const pedido = cenarioRescisao(e, anos, t, 'pedido-demissao', 'trabalhado');
  const acordo = cenarioRescisao(e, anos, t, 'acordo', 'indenizado');
  const justa = cenarioRescisao(e, anos, t, 'justa-causa', 'nenhum');
  const sd = seguroDesemprego(
    { salarios: [e.valor, e.valor, e.valor], meses: Math.min(36, anos * 12), solicitacao: 1 },
    t
  );
  const v = rot(e);
  const tempo = `${anos} ${plural(anos, 'ano', 'anos')}`;
  const comp = [r, acordo, pedido, justa].map(x => ({
    classe: x === r ? 'total' : '',
    celulas: [
      TIPOS_RESCISAO[x.tipo],
      brl(x.totalVerbas),
      brl(x.totalDescontos),
      brl(x.liquido),
      x.fgts.totalSaque > 0 ? brl(x.fgts.totalSaque) : '—',
      brl(x.totalGeral),
    ],
  }));
  const porTempo = GRADE_RESCISAO.anos.map(a => {
    const x = cenarioRescisao(e, a, t, 'sem-justa-causa', 'indenizado');
    const nome = `${a} ${plural(a, 'ano', 'anos')}`;
    return {
      classe: a === anos ? 'total' : '',
      celulas: [
        a === anos ? nome : `<a href="${site.url('/rescisao/' + slugRescisao(e, a) + '/')}">${nome}</a>`,
        `${x.avisoPrevio.dias} dias`,
        brl(x.liquido),
        brl(x.fgts.totalSaque),
        brl(x.totalGeral),
      ],
    };
  });
  const porSalario = lista.map(x => {
    const y = cenarioRescisao(x, anos, t, 'sem-justa-causa', 'indenizado');
    return {
      classe: x === e ? 'total' : '',
      celulas: [
        x === e
          ? brl(x.valor)
          : `<a href="${site.url('/rescisao/' + slugRescisao(x, anos) + '/')}">${brl(x.valor)}</a>`,
        brl(y.liquido),
        brl(y.fgts.totalSaque),
        brl(y.totalGeral),
      ],
    };
  });
  const faq = [
    {
      pergunta: `Quanto recebe na rescisão quem ganha ${v} e tem ${tempo} de casa?`,
      resposta: `Na demissão sem justa causa, com aviso prévio indenizado e um período de férias vencido, a rescisão líquida fica em ${brl(r.liquido)}. Somando o FGTS estimado e a multa de 40% (${brl(r.fgts.totalSaque)}), o total chega a ${brl(r.totalGeral)}.`,
    },
    {
      pergunta: `De quantos dias é o aviso prévio com ${tempo} de empresa?`,
      resposta: `${r.avisoPrevio.dias} dias: 30 dias mais 3 por ano completo de trabalho, até o limite de 90 dias (Lei 12.506/2011). Indenizado, vale ${brl((e.valor / 30) * r.avisoPrevio.dias)} para um salário de ${brl(e.valor)}.`,
    },
    {
      pergunta: `E se eu pedir demissão?`,
      resposta: `Você recebe saldo de salário, 13º proporcional e férias vencidas e proporcionais com 1/3: ${brl(pedido.liquido)} líquidos neste cenário, cumprindo o aviso. Não há multa de 40%, o FGTS fica retido e não há seguro-desemprego.`,
    },
    {
      pergunta: `Tenho direito a seguro-desemprego?`,
      resposta: sd.temDireito
        ? `Na demissão sem justa causa, sim. Com ${tempo} de carteira e média salarial de ${brl(e.valor)}, a primeira solicitação dá ${sd.parcelas} parcelas de ${brl(sd.valor)}${t.seguroDesemprego.provisorio ? ' (tabela provisória)' : ''}.`
        : `Na primeira solicitação é preciso ter pelo menos ${sd.carencia} meses trabalhados nos últimos 18.`,
    },
  ];
  const corpo = `<section class="prosa"><h2>O cenário desta conta</h2>
<ul><li>Salário bruto de ${brl(e.valor)}, sem dependentes.</li>
<li>Admissão em ${formataData(r.datas.admissao)} e saída em ${formataData(r.datas.saida)}: exatamente ${tempo} de casa.</li>
<li>Demissão sem justa causa, com aviso prévio indenizado de ${r.avisoPrevio.dias} dias.</li>
<li>O último período de férias (que acabou de vencer) ainda não foi tirado; os anteriores, sim.</li>
<li>Saldo do FGTS estimado: ${pct(t.fgts.aliquota)} do salário atual por mês trabalhado, mais o 13º de cada ano, sem juros nem correção.</li></ul>
<p>Seu caso quase certamente tem datas diferentes. Use a <a href="${site.url('/rescisao/')}?salario=${e.valor}&amp;ano=${t.ano}">calculadora de rescisão</a> para informar as suas.</p></section>
<section class="resultado" aria-label="Conta completa">${mostraRescisao(r, t)}</section>
<section class="secao prosa"><h2>O que entra na conta</h2>
<p>O <strong>saldo de salário</strong> paga os dias trabalhados no mês da saída (aqui, o mês de junho inteiro). O <strong>aviso prévio indenizado</strong> de ${r.avisoPrevio.dias} dias vale ${brl((e.valor / 30) * r.avisoPrevio.dias)} e ainda empurra o fim do contrato para ${formataData(r.datas.projetada)}; por isso aparecem ${r.avos.decimoAviso}/12 de 13º e ${r.avos.feriasAviso}/12 de férias "sobre o aviso".</p>
<p>O <strong>13º proporcional</strong> conta os meses do ano até a saída (${r.avos.decimo}/12). As <strong>férias vencidas</strong> valem um salário mais um terço. INSS e Imposto de Renda incidem só sobre o saldo de salário e o 13º; aviso indenizado e férias indenizadas são pagos sem desconto.</p>
<p>O <strong>FGTS</strong> não vem no termo de rescisão: a empresa deposita a multa de ${pct(t.fgts.multaSemJustaCausa)} na sua conta vinculada e a Caixa libera o saque.</p></section>
<section class="secao prosa"><h2>Comparação: e se o desligamento fosse de outro tipo?</h2>
${tabela(['Tipo', 'Verbas', 'Descontos', 'Líquido', 'FGTS que saca', 'Total'], comp, { rotulo: 'Comparação por tipo de desligamento' })}
<p>Mesmo salário e mesmas datas. No acordo do art. 484-A o aviso indenizado cai pela metade, a multa é de ${pct(t.fgts.multaAcordo)} e o saque é de ${pct(t.fgts.saqueAcordo)} do saldo. No pedido de demissão consideramos o aviso cumprido. Na justa causa sobram o saldo de salário e as férias vencidas.</p></section>
<section class="secao prosa"><h2>Seguro-desemprego</h2>
<p>${sd.temDireito ? `Dispensado sem justa causa, com ${tempo} de carteira e salário de ${brl(e.valor)}, você teria direito, na primeira solicitação, a <strong>${sd.parcelas} parcelas de ${brl(sd.valor)}</strong> (total de ${brl(sd.total)})${t.seguroDesemprego.provisorio ? ', pela tabela provisória' : ''}.` : 'Com esse tempo de trabalho não há direito na primeira solicitação.'} Confira na <a href="${site.url('/seguro-desemprego/')}">calculadora de seguro-desemprego</a>.</p></section>
<section class="secao prosa"><h2>Mesmo salário, outro tempo de casa</h2>
${tabela(['Tempo de casa', 'Aviso prévio', 'Rescisão líquida', 'FGTS + multa', 'Total'], porTempo, { rotulo: 'Rescisão por tempo de casa' })}</section>
<section class="secao prosa"><h2>${tempo} de casa, outros salários</h2>
${tabela(['Salário', 'Rescisão líquida', 'FGTS + multa', 'Total'], porSalario, { rotulo: 'Rescisão por salário' })}
<p><a href="${site.url('/rescisao/exemplos/')}">Ver todos os exemplos de rescisão</a></p></section>`;
  return moldura(site, {
    t,
    caminho,
    selo: `Exemplo com a tabela de ${t.ano}`,
    h1: e.minimo
      ? `Rescisão de quem ganha um salário mínimo com ${tempo} de casa`
      : `Rescisão de quem ganha ${brlCurto(e.valor)} com ${tempo} de casa`,
    lide: `Demitido sem justa causa em ${t.ano}, com salário de <strong>${brl(e.valor)}</strong> e ${tempo} de empresa, o trabalhador recebe cerca de <strong>${brl(r.liquido)}</strong> de rescisão líquida, mais <strong>${brl(r.fgts.totalSaque)}</strong> de FGTS com a multa de 40%.`,
    titulo: `Rescisão de quem ganha ${e.minimo ? 'salário mínimo' : brlCurto(e.valor)} com ${tempo} de casa (${t.ano})`,
    descricao: `Exemplo de rescisão em ${t.ano} para salário de ${brl(e.valor)} e ${tempo} de casa: ${brl(r.liquido)} líquidos sem justa causa, aviso de ${r.avisoPrevio.dias} dias, FGTS, multa de 40% e comparação com pedido de demissão e acordo.`,
    migalhas: [
      ['/rescisao/', 'Rescisão'],
      ['/rescisao/exemplos/', 'Exemplos'],
      [caminho, `${e.minimo ? 'Mínimo' : brlCurto(e.valor)}, ${tempo}`],
    ],
    corpo,
    faq,
    relacionadas: ['rescisao', 'seguro-desemprego', 'fgts', 'ferias'],
    fontes: ['salarioMinimo', 'inss', 'irrf', 'fgts', 'avisoPrevio', 'seguroDesemprego'],
  });
}

function paginaExemplosRescisao(site, lista, t) {
  const linhas = lista.map(e => [
    e.minimo ? brl(e.valor) + ' (mínimo)' : brl(e.valor),
    ...GRADE_RESCISAO.anos.map(
      a =>
        `<a href="${site.url('/rescisao/' + slugRescisao(e, a) + '/')}">${brl(cenarioRescisao(e, a, t, 'sem-justa-causa', 'indenizado').totalGeral)}</a>`
    ),
  ]);
  return moldura(site, {
    t,
    caminho: '/rescisao/exemplos/',
    selo: `Exemplos com a tabela de ${t.ano}`,
    h1: `Exemplos de rescisão por salário e tempo de casa (${t.ano})`,
    lide: `Quanto recebe quem é demitido sem justa causa, para ${lista.length} salários e ${GRADE_RESCISAO.anos.length} tempos de empresa. O valor de cada célula soma a rescisão líquida, o FGTS estimado e a multa de 40%.`,
    titulo: `Exemplos de rescisão por salário e tempo de casa em ${t.ano}`,
    descricao: `Tabela com ${lista.length * GRADE_RESCISAO.anos.length} exemplos de rescisão sem justa causa em ${t.ano}: salários do mínimo a ${brlCurto(lista[lista.length - 1].valor)}, de 1 a 10 anos de casa, com link para a conta completa de cada um.`,
    migalhas: [
      ['/rescisao/', 'Rescisão'],
      ['/rescisao/exemplos/', 'Exemplos'],
    ],
    corpo: `<section class="prosa larga"><p>Todos os exemplos usam o mesmo cenário: demissão sem justa causa em 30 de junho de ${t.ano}, aviso prévio indenizado, um período de férias vencido e ainda não tirado, sem dependentes, e FGTS estimado em ${pct(t.fgts.aliquota)} do salário atual por mês trabalhado. Clique no valor para ver a conta aberta, a comparação com pedido de demissão, acordo e justa causa, e o seguro-desemprego.</p>
${tabela(['Salário', ...GRADE_RESCISAO.anos.map(a => `${a} ${plural(a, 'ano', 'anos')}`)], linhas, { rotulo: 'Exemplos de rescisão', legenda: 'Rescisão líquida + FGTS com multa de 40%' })}
<p>O tempo de casa pesa de três formas: aumenta o aviso prévio (3 dias por ano), aumenta o saldo do FGTS e, com ele, a multa. Para datas e situações diferentes, use a <a href="${site.url('/rescisao/')}">calculadora de rescisão</a>.</p></section>`,
    relacionadas: ['rescisao', 'seguro-desemprego', 'fgts'],
    fontes: ['salarioMinimo', 'inss', 'irrf', 'fgts', 'avisoPrevio'],
  });
}

// ---------- montagem ----------

export function paginasProgramaticas(site) {
  const { ctx } = site;
  const t = ctx.t;
  const paginas = [];

  // salário líquido: ano vigente no endereço curto; os outros anos em /salario-liquido/<ano>/
  for (const ano of ctx.anos) {
    const tb = ctx.tabelas[ano];
    const lista = entradas(VALORES_SALARIO, tb);
    const outro = ctx.tabelas[ano === ctx.ano ? (ctx.tabelas[ano + 1] ? ano + 1 : ano - 1) : ctx.ano] || null;
    lista.forEach((e, i) =>
      paginas.push(paginaSalario(site, e, i, lista, tb, outro && outro.ano !== ano ? outro : null))
    );
    paginas.push(paginaTabelaSalario(site, lista, tb));
    if (ano === ctx.ano) {
      // endereços com o ano vigente apontam para o endereço curto (que sempre mostra o ano corrente)
      paginas.push(redireciona(site, `/salario-liquido/${ano}/`, '/salario-liquido/tabela/'));
      for (const e of lista)
        paginas.push(redireciona(site, `/salario-liquido/${ano}/${e.slug}/`, `/salario-liquido/${e.slug}/`));
    }
  }

  const lista500 = entradas(VALORES_500, t);
  lista500.forEach((e, i) => paginas.push(paginaDecimo(site, e, i, lista500, t)));
  paginas.push(
    paginaTabelaSimples(site, lista500, t, {
      slug: 'decimo-terceiro',
      nome: '13º salário',
      h1: `Tabela do 13º salário ${t.ano} por faixa de salário`,
      lide: `Valor da 1ª e da 2ª parcela do 13º para ${lista500.length} salários, já com INSS e Imposto de Renda de ${t.ano}.`,
      titulo: `Tabela do 13º salário ${t.ano}: 1ª e 2ª parcelas por salário`,
      descricao: `Tabela do 13º salário de ${t.ano} para ${lista500.length} valores de salário: 1ª parcela, descontos de INSS e IR, 2ª parcela e total líquido.`,
      intro: `<p>Valores para quem trabalhou os 12 meses do ano e não tem dependentes. A 1ª parcela é metade do salário, sem descontos; INSS e IR saem inteiros da 2ª. Clique no salário para ver a conta e a tabela proporcional por meses trabalhados.</p>`,
      cabecalhos: ['Salário', '1ª parcela', 'INSS', 'IR', '2ª parcela', 'Líquido total'],
      colunas: e => {
        const r = decimoTerceiro({ salario: e.valor }, t);
        return [brl(r.primeira), brl(r.inss.valor), brl(r.irrf.valor), brl(r.segunda), brl(r.liquido)];
      },
      relacionadas: ['decimo-terceiro', 'salario-liquido', 'ferias'],
    })
  );
  lista500.forEach((e, i) => paginas.push(paginaFerias(site, e, i, lista500, t)));
  paginas.push(
    paginaTabelaSimples(site, lista500, t, {
      slug: 'ferias',
      nome: 'Férias',
      h1: `Tabela de férias ${t.ano} por faixa de salário`,
      lide: `Valor líquido de 30 dias de férias com o terço constitucional para ${lista500.length} salários, com a tabela de ${t.ano}.`,
      titulo: `Tabela de férias ${t.ano}: valor líquido com 1/3 por salário`,
      descricao: `Tabela do valor das férias em ${t.ano} para ${lista500.length} salários: férias + 1/3, INSS, IR e líquido de 30 dias, e o líquido vendendo 10 dias.`,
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
    })
  );

  const listaResc = entradas(GRADE_RESCISAO.salarios, t);
  for (const e of listaResc)
    for (const a of GRADE_RESCISAO.anos) paginas.push(paginaRescisao(site, e, a, listaResc, t));
  paginas.push(paginaExemplosRescisao(site, listaResc, t));
  return paginas;
}

/** Bloco de links para as páginas por valor, mostrado dentro das calculadoras. */
export function extrasCalculadora(site, slug) {
  const t = site.ctx.t;
  const chips = itens =>
    `<ul class="etiquetas">${itens.map(([p, n]) => `<li><a href="${site.url(p)}">${n}</a></li>`).join('')}</ul>`;
  if (slug === 'salario-liquido') {
    const escolhidos = [
      2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 7500, 8000, 10000, 12000, 15000, 20000, 30000,
    ];
    return `<section class="secao"><h2>Salário líquido por valor em ${t.ano}</h2>${chips([['/salario-liquido/salario-minimo/', 'Salário mínimo'], ...escolhidos.map(v => [`/salario-liquido/${v}/`, brlCurto(v)]), ['/salario-liquido/tabela/', 'Tabela completa →']])}</section>`;
  }
  if (slug === 'decimo-terceiro' || slug === 'ferias') {
    const escolhidos = [2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 15000];
    return `<section class="secao"><h2>${slug === 'ferias' ? 'Férias' : '13º'} por salário em ${t.ano}</h2>${chips([[`/${slug}/salario-minimo/`, 'Salário mínimo'], ...escolhidos.map(v => [`/${slug}/${v}/`, brlCurto(v)]), [`/${slug}/tabela/`, 'Tabela completa →']])}</section>`;
  }
  if (slug === 'rescisao') {
    return `<section class="secao"><h2>Exemplos prontos de rescisão</h2>${chips([...[2000, 3000, 5000].flatMap(v => [1, 3, 5].map(a => [`/rescisao/${v}-reais-${a}-${a === 1 ? 'ano' : 'anos'}/`, `${brlCurto(v)}, ${a} ${a === 1 ? 'ano' : 'anos'}`])), ['/rescisao/exemplos/', 'Todos os exemplos →']])}</section>`;
  }
  return '';
}
