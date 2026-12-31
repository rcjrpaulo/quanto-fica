// "Rescisão de quem ganha R$ X com N anos" e a página com todos os exemplos.
import { brl, brlCurto, pct, plural } from '../../calc/util.js';
import { formataData } from '../../calc/datas.js';
import { rescisao, TIPOS_RESCISAO } from '../../calc/rescisao.js';
import { seguroDesemprego } from '../../calc/seguro.js';
import { mostraRescisao, tabela } from '../../ui/render.js';
import { GRADE_RESCISAO, moldura, rot } from './comum.js';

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

function linhasPorTempo(site, e, anos, t) {
  return GRADE_RESCISAO.anos.map(a => {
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
}

function linhasPorSalario(site, e, anos, lista, t) {
  return lista.map(x => {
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
}

function perguntasRescisao(e, t, { r, pedido, sd, tempo }) {
  const v = rot(e);
  return [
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
}

function corpoRescisao(site, e, t, { r, sd, tempo, comp, porTempo, porSalario }) {
  return `<section class="prosa"><h2>O cenário desta conta</h2>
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
}

export function paginaRescisao(site, e, anos, lista, t) {
  const caminho = `/rescisao/${slugRescisao(e, anos)}/`;
  const r = cenarioRescisao(e, anos, t, 'sem-justa-causa', 'indenizado');
  const pedido = cenarioRescisao(e, anos, t, 'pedido-demissao', 'trabalhado');
  const acordo = cenarioRescisao(e, anos, t, 'acordo', 'indenizado');
  const justa = cenarioRescisao(e, anos, t, 'justa-causa', 'nenhum');
  const sd = seguroDesemprego(
    { salarios: [e.valor, e.valor, e.valor], meses: Math.min(36, anos * 12), solicitacao: 1 },
    t
  );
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
  const corpo = corpoRescisao(site, e, t, {
    r,
    sd,
    tempo,
    comp,
    porTempo: linhasPorTempo(site, e, anos, t),
    porSalario: linhasPorSalario(site, e, anos, lista, t),
  });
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
    faq: perguntasRescisao(e, t, { r, pedido, sd, tempo }),
    relacionadas: ['rescisao', 'seguro-desemprego', 'fgts', 'ferias'],
    fontes: ['salarioMinimo', 'inss', 'irrf', 'fgts', 'avisoPrevio', 'seguroDesemprego'],
  });
}

export function paginaExemplosRescisao(site, lista, t) {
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
