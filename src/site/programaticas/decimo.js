// "13º de quem ganha R$ X" e a tabela do 13º por salário.
import { brl, brlCurto, plural } from '../../calc/util.js';
import { salarioLiquido } from '../../calc/salario.js';
import { decimoTerceiro } from '../../calc/decimo.js';
import { mostraDecimo, tabela } from '../../ui/render.js';
import { moldura, paginaTabelaSimples, rot, rotCurto, seloDaTabela, vizinhos } from './comum.js';
import { textoInss, textoIr } from './textos.js';

/** 13º proporcional, de 12 meses trabalhados até 1. */
function linhasPorMes(e, t) {
  return Array.from({ length: 12 }, (_, k) => {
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
}

function linhasComDependentes(e, t) {
  return [0, 1, 2].map(d => {
    const x = decimoTerceiro({ salario: e.valor, dependentes: d }, t);
    return [
      d === 0 ? 'Sem dependentes' : `${d} ${plural(d, 'dependente', 'dependentes')}`,
      brl(x.irrf.valor),
      brl(x.segunda),
      brl(x.liquido),
    ];
  });
}

function linhasVizinhas(site, e, i, lista, t) {
  return vizinhos(lista, i).map(x => {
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
}

function perguntasDecimo(e, r, t) {
  const v = rot(e);
  return [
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
}

export function paginaDecimo(site, e, i, lista, t) {
  const caminho = `/decimo-terceiro/${e.slug}/`;
  const r = decimoTerceiro({ salario: e.valor }, t);
  const mensal = salarioLiquido({ bruto: e.valor }, t);
  const corpo = `<section class="resultado" aria-label="Conta completa">${mostraDecimo(r, t)}</section>
<p class="mt"><a class="botao" href="${site.url('/decimo-terceiro/')}?salario=${e.valor}&amp;ano=${t.ano}">Refazer com seus dados</a></p>
<section class="secao prosa"><h2>Como a conta é feita</h2>
<p>O 13º de quem trabalhou os 12 meses é igual a um salário bruto: ${brl(r.bruto)}. A primeira parcela é metade disso, ${brl(r.primeira)}, paga sem nenhum desconto.</p>
<p>${textoInss(r.inss, t, '13º')}</p>
<p>${textoIr(r.irrf, t, '13º')}</p>
<p>A segunda parcela é o que falta: ${brl(r.bruto)} − ${brl(r.primeira)} − ${brl(r.inss.valor)}${r.irrf.valor > 0 ? ` − ${brl(r.irrf.valor)}` : ''} = <strong>${brl(r.segunda)}</strong>. Os descontos do 13º são calculados à parte do salário de dezembro, que continua com o líquido normal de ${brl(mensal.liquido)}.</p></section>
<section class="secao prosa"><h2>13º proporcional: quem não trabalhou o ano todo</h2>
<p>Cada mês com pelo menos 15 dias de trabalho vale 1/12. Veja o valor para cada quantidade de meses, com salário de ${brl(e.valor)}:</p>
${tabela(['Meses trabalhados', 'Bruto', '1ª parcela', 'INSS', 'IR', '2ª parcela', 'Líquido total'], linhasPorMes(e, t), { rotulo: '13º proporcional' })}</section>
<section class="secao prosa"><h2>Com dependentes</h2>
${tabela(['Situação', 'IR do 13º', '2ª parcela', 'Líquido total'], linhasComDependentes(e, t), { rotulo: '13º com dependentes' })}
<p>Horas extras, comissões e adicionais habituais entram no 13º pela média do ano. Se for o seu caso, informe a média na calculadora.</p></section>
<section class="secao prosa"><h2>Salários próximos</h2>
${tabela(['Salário', '1ª parcela', '2ª parcela', 'Líquido total'], linhasVizinhas(site, e, i, lista, t), { rotulo: '13º de salários próximos' })}
<p><a href="${site.url('/decimo-terceiro/tabela/')}">Ver o 13º de todos os valores</a> · <a href="${site.url('/salario-liquido/' + (e.minimo ? 'salario-minimo' : e.slug) + '/')}">Salário líquido de ${rotCurto(e)}</a> · <a href="${site.url('/ferias/' + e.slug + '/')}">Férias de quem ganha ${rotCurto(e)}</a></p></section>`;
  return moldura(site, {
    t,
    caminho,
    selo: seloDaTabela(t),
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
    faq: perguntasDecimo(e, r, t),
    relacionadas: ['decimo-terceiro', 'ferias', 'salario-liquido', 'rescisao'],
  });
}

export function paginaTabelaDecimo(site, lista, t) {
  return paginaTabelaSimples(site, lista, t, {
    slug: 'decimo-terceiro',
    nome: '13º salário',
    h1: `Tabela do 13º salário ${t.ano} por faixa de salário`,
    lide: `Valor da 1ª e da 2ª parcela do 13º para ${lista.length} salários, já com INSS e Imposto de Renda de ${t.ano}.`,
    titulo: `Tabela do 13º salário ${t.ano}: 1ª e 2ª parcelas por salário`,
    descricao: `Tabela do 13º salário de ${t.ano} para ${lista.length} valores de salário: 1ª parcela, descontos de INSS e IR, 2ª parcela e total líquido.`,
    intro: `<p>Valores para quem trabalhou os 12 meses do ano e não tem dependentes. A 1ª parcela é metade do salário, sem descontos; INSS e IR saem inteiros da 2ª. Clique no salário para ver a conta e a tabela proporcional por meses trabalhados.</p>`,
    cabecalhos: ['Salário', '1ª parcela', 'INSS', 'IR', '2ª parcela', 'Líquido total'],
    colunas: e => {
      const r = decimoTerceiro({ salario: e.valor }, t);
      return [brl(r.primeira), brl(r.inss.valor), brl(r.irrf.valor), brl(r.segunda), brl(r.liquido)];
    },
    relacionadas: ['decimo-terceiro', 'salario-liquido', 'ferias'],
  });
}
