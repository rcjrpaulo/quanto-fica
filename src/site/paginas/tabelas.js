// Página com todas as tabelas do ano e a fonte oficial de cada número.
import { brl, brlCurto, num, pct } from '../../calc/util.js';
import { inssEmpregado } from '../../calc/inss.js';
import { dasMei } from '../../calc/mei.js';
import { esc, tabela } from '../../ui/render.js';
import { dataBr } from './comum.js';

function fonte(f) {
  return f ? `<p class="fonte">Fonte: <a href="${esc(f.url)}" rel="noopener noreferrer">${esc(f.nome)}</a></p>` : '';
}

function tabelasSalarioEInss(t) {
  const sm = t.salarioMinimo;
  let h = `<h3>Salário mínimo</h3>${tabela(['', 'Valor'], [['Mensal', brl(sm.mensal)], ['Por dia', brl(sm.diario)], [`Por hora${sm.horaAposTransicao ? ' (divisor ' + t.trabalho.divisorMensal + ')' : ''}`, brl(sm.hora)], ...(sm.horaAposTransicao ? [[`Por hora a partir de ${dataBr(t.trabalho.transicao.aPartirDe)} (divisor ${t.trabalho.transicao.divisorMensal})`, brl(sm.horaAposTransicao)]] : [])], { rotulo: 'Salário mínimo ' + t.ano })}${fonte(sm.fonte)}`;
  h += `<h3>INSS do empregado${t.inss.provisorio ? ' — provisória' : ''}</h3>`;
  if (t.inss.provisorio) h += `<p>${esc(t.inss.notaProvisorio)}</p>`;
  h += tabela(
    ['Salário de contribuição', 'Alíquota', 'INSS acumulado no fim da faixa'],
    t.inss.faixas.map((f, i, a) => [
      i === 0 ? `até ${brl(f.ate)}` : `de ${brl(a[i - 1].ate + 0.01)} a ${brl(f.ate)}`,
      pct(f.aliquota),
      brl(inssEmpregado(f.ate, t).valor),
    ]),
    { rotulo: 'INSS ' + t.ano }
  );
  h += `<p>Teto: ${brl(t.inss.teto)}. Desconto máximo: ${brl(inssEmpregado(t.inss.teto, t).valor)}. Contribuinte individual e facultativo: ${pct(t.inss.contribuinteIndividual.aliquotaNormal)} (plano normal), ${pct(t.inss.contribuinteIndividual.aliquotaSimplificada)} sobre o mínimo (simplificado) ou ${pct(t.inss.contribuinteIndividual.aliquotaBaixaRenda)} sobre o mínimo (baixa renda e MEI).</p>${fonte(t.inss.fonte)}`;
  return h;
}

function tabelasIr(t) {
  const r = t.irrf.reducao;
  let h = `<h3>Imposto de Renda na fonte (mensal)</h3>${tabela(
    ['Base de cálculo', 'Alíquota', 'Parcela a deduzir'],
    t.irrf.faixas.map((f, i, a) => [
      i === 0
        ? `até ${brl(f.ate)}`
        : f.ate === null
          ? `acima de ${brl(a[i - 1].ate)}`
          : `de ${brl(a[i - 1].ate + 0.01)} a ${brl(f.ate)}`,
      f.aliquota ? pct(f.aliquota) : 'isento',
      f.deduzir ? brl(f.deduzir) : '—',
    ]),
    { rotulo: 'IRRF ' + t.ano }
  )}<p>Dedução por dependente: ${brl(t.irrf.deducaoDependente)}. Desconto simplificado mensal: ${brl(t.irrf.descontoSimplificado)}.</p>${fonte(t.irrf.fonte)}`;
  h += `<h3>Redução do IR (Lei 15.270/2025)</h3>${tabela(
    ['Rendimento tributável do mês', 'Redução do imposto'],
    [
      [`até ${brl(r.limiteIsencao)}`, `até ${brl(r.reducaoMaxima)} (imposto zero)`],
      [
        `de ${brl(r.limiteIsencao + 0.01)} a ${brl(r.limiteParcial)}`,
        `${brl(r.constante)} − (${num(r.coeficiente, 6)} × rendimento)`,
      ],
      [`acima de ${brl(r.limiteParcial)}`, 'sem redução'],
    ],
    { rotulo: 'Redução do IR ' + t.ano }
  )}${fonte(t.irrf.fonteReducao)}`;
  return h;
}

function tabelasSeguroEFgts(t) {
  const sd = t.seguroDesemprego;
  let h = `<h3>Seguro-desemprego${sd.provisorio ? ' — provisória' : ''}</h3>`;
  if (sd.provisorio) h += `<p>${esc(sd.notaProvisorio)}</p>`;
  h += tabela(
    ['Média dos 3 últimos salários', 'Valor da parcela'],
    [
      [`até ${brl(sd.faixas[0].ate)}`, `média × ${num(sd.faixas[0].fator, 1)}`],
      [
        `de ${brl(sd.faixas[0].ate + 0.01)} a ${brl(sd.faixas[1].ate)}`,
        `(média − ${brl(sd.faixas[0].ate)}) × ${num(sd.faixas[1].fator, 1)} + ${brl(sd.faixas[1].soma)}`,
      ],
      [`acima de ${brl(sd.faixas[1].ate)}`, `${brl(sd.maximo)} (teto)`],
    ],
    { rotulo: 'Seguro-desemprego ' + t.ano }
  );
  h += `<p>Parcela mínima: ${brl(sd.minimo)}. Valores com centavos são arredondados para o real inteiro acima.</p>${fonte(sd.fonte)}`;
  h += `<h3>Salário-família${t.salarioFamilia.provisorio ? ' — provisório' : ''}</h3><p>Cota de ${brl(t.salarioFamilia.cota)} por filho de até 14 anos (ou inválido), para quem recebe até ${brl(t.salarioFamilia.limiteRemuneracao)} por mês.</p>${fonte(t.salarioFamilia.fonte)}`;
  h += `<h3>FGTS</h3><p>Depósito de ${pct(t.fgts.aliquota)} do salário (${pct(t.fgts.aliquotaAprendiz)} para aprendiz). Multa de ${pct(t.fgts.multaSemJustaCausa)} na demissão sem justa causa e de ${pct(t.fgts.multaAcordo)} no acordo, com saque de ${pct(t.fgts.saqueAcordo)} do saldo.</p>${tabela(
    ['Saldo', 'Alíquota', 'Parcela adicional'],
    t.fgts.saqueAniversario.map((f, i, a) => [
      i === 0
        ? `até ${brl(f.ate)}`
        : f.ate === null
          ? `acima de ${brl(a[i - 1].ate)}`
          : `de ${brl(a[i - 1].ate + 0.01)} a ${brl(f.ate)}`,
      pct(f.aliquota),
      f.adicional ? brl(f.adicional) : '—',
    ]),
    { legenda: 'Saque-aniversário', rotulo: 'Saque-aniversário' }
  )}${fonte(t.fgts.fonte)}`;
  return h;
}

function tabelasMeiESimples(t) {
  const m = t.mei;
  const s = t.simples;
  const das = (atividade, caminhoneiro) => dasMei({ atividade, caminhoneiro }, t);
  let h = `<h3>MEI${m.provisorio ? ' — parte provisória' : ''}</h3>`;
  if (m.provisorio) h += `<p>${esc(m.notaProvisorio)}</p>`;
  h += tabela(
    ['Atividade', 'DAS mensal', ...(m.cbsIbs ? ['Com CBS + IBS'] : []), 'MEI Caminhoneiro'],
    [
      ['comercio', 'Comércio ou indústria'],
      ['servicos', 'Serviços'],
      ['ambos', 'Comércio e serviços'],
    ].map(([k, nome]) => [
      nome,
      brl(das(k).total),
      ...(m.cbsIbs ? [brl(das(k).totalComCbsIbs)] : []),
      brl(das(k, true).total),
    ]),
    { rotulo: 'DAS do MEI ' + t.ano }
  );
  h += `<p>Limite de faturamento: ${brl(m.limiteAnual)} por ano (${brl(m.limiteMensal)} por mês no ano de abertura). MEI Caminhoneiro: ${brl(m.limiteAnualCaminhoneiro)}. Até ${m.maxEmpregados} ${m.maxEmpregados === 1 ? 'empregado' : 'empregados'}.</p>${fonte(m.fonte)}`;
  h += `<h3>Simples Nacional — Anexos III e V (serviços)</h3>${tabela(
    ['Receita bruta em 12 meses', 'Anexo III', 'Deduzir (III)', 'Anexo V', 'Deduzir (V)'],
    s.anexoIII.map((f, i) => [
      `até ${brlCurto(f.ate)}`,
      pct(f.aliquota),
      f.deduzir ? brlCurto(f.deduzir) : '—',
      pct(s.anexoV[i].aliquota),
      s.anexoV[i].deduzir ? brlCurto(s.anexoV[i].deduzir) : '—',
    ]),
    { rotulo: 'Simples Nacional ' + t.ano }
  )}<p>Fator R: folha de pagamento (com pró-labore) dos últimos 12 meses ÷ receita dos últimos 12 meses. A partir de ${pct(s.fatorR)}, as atividades do Anexo V são tributadas pelo Anexo III.</p>${fonte(s.fonte)}`;
  return h;
}

function tabelaJornada(t) {
  const tr = t.trabalho;
  return `<h3>Jornada e adicionais</h3>${tabela(
    ['Regra', 'Valor'],
    [
      [
        'Jornada semanal máxima',
        `${tr.jornadaSemanal} horas` +
          (tr.transicao ? `; ${tr.transicao.jornadaSemanal} horas a partir de ${dataBr(tr.transicao.aPartirDe)}` : ''),
      ],
      [
        'Divisor do salário-hora',
        `${tr.divisorMensal}` +
          (tr.transicao ? `; ${tr.transicao.divisorMensal} a partir de ${dataBr(tr.transicao.aPartirDe)}` : ''),
      ],
      ['Hora extra', `no mínimo ${pct(tr.adicionalHoraExtra)} a mais`],
      ['Adicional noturno (urbano)', `${pct(tr.adicionalNoturno)}, hora de ${num(tr.minutosHoraNoturna, 1)} minutos`],
      [
        'Aviso prévio',
        `${t.avisoPrevio.diasBase} dias + ${t.avisoPrevio.diasPorAno} por ano completo, até ${t.avisoPrevio.maximoDias}`,
      ],
    ],
    { rotulo: 'Jornada ' + t.ano }
  )}${fonte(tr.fonte)}`;
}

function blocoTabelas(t) {
  let h = `<section class="secao" id="ano-${t.ano}"><h2>Tabelas de ${t.ano}${t.provisorio ? ' (parte provisória)' : ''}</h2>`;
  if (t.provisorio) h += `<div class="aviso" role="note"><strong>Atenção:</strong> ${esc(t.notaProvisorio)}</div>`;
  return (
    h +
    tabelasSalarioEInss(t) +
    tabelasIr(t) +
    tabelasSeguroEFgts(t) +
    tabelasMeiESimples(t) +
    tabelaJornada(t) +
    '</section>'
  );
}

export function paginaTabelas(site) {
  const { ctx } = site;
  const ordem = [ctx.ano, ...ctx.anos.filter(a => a !== ctx.ano)];
  const corpo = `<article class="prosa larga"><div class="abre"><h1>Tabelas de ${ctx.anos.join(' e ')}: INSS, IR, salário mínimo, seguro-desemprego e MEI</h1><p class="lide">Todos os números que as calculadoras do ${esc(site.cfg.nome)} usam, com a norma que fixou cada um. Conferidos em ${dataBr(ctx.t.conferidoEm)}.</p></div>
<ul class="etiquetas">${ordem.map(a => `<li><a href="#ano-${a}">Tabelas de ${a}</a></li>`).join('')}</ul>
${ordem.map(a => blocoTabelas(ctx.tabelas[a])).join('')}
</article>`;
  return {
    caminho: '/tabelas/',
    html: site.pagina({
      caminho: '/tabelas/',
      titulo: `Tabelas ${ctx.anos.join(' e ')}: INSS, IRRF, salário mínimo, seguro-desemprego, MEI`,
      descricao: `Tabela do INSS, do Imposto de Renda na fonte, salário mínimo, seguro-desemprego, salário-família, FGTS, DAS do MEI e Simples Nacional de ${ctx.anos.join(' e ')}, com a fonte oficial de cada número.`,
      migalhas: [['/tabelas/', 'Tabelas']],
      corpo,
    }),
  };
}
