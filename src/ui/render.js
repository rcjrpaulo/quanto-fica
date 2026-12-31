// Transforma o resultado dos módulos de cálculo em HTML. Roda igual no build (páginas estáticas)
// e no navegador (resultado ao vivo), então o que o Google lê é o mesmo que a pessoa vê.
import { brl, brlCurto, pct, num, plural } from '../calc/util.js';
import { formataData } from '../calc/datas.js';
import { avisosProvisorios } from '../calc/tabelas.js';
import { TIPOS_RESCISAO, TIPOS_AVISO } from '../calc/rescisao.js';
import { ATIVIDADES_MEI } from '../calc/mei.js';
import { PLANOS_INSS } from '../calc/inss.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/** Escapador único do site: todo texto que não é nosso passa por aqui antes de entrar em HTML. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"'`]/g, c => ESCAPES[c]);
}

// ---------- peças ----------

export function topo(rotulo, valor, sub) {
  return `<div class="res-topo"><p class="res-rotulo">${rotulo}</p><p class="res-valor">${valor}</p>${sub ? `<p class="res-sub">${sub}</p>` : ''}</div>`;
}

/** linhas: [rotulo, valor, { detalhe, tipo: 'mais'|'menos'|'total'|'info' }] */
export function recibo(titulo, linhas) {
  const corpo = linhas
    .filter(Boolean)
    .map(([rotulo, valor, o = {}]) => {
      const sinal = o.tipo === 'menos' ? '<span aria-hidden="true">−&nbsp;</span>' : '';
      const lido = o.tipo === 'menos' ? '<span class="so-leitor">menos </span>' : '';
      return `<tr class="${o.tipo || 'info'}"><th scope="row">${rotulo}${o.detalhe ? ` <small>${o.detalhe}</small>` : ''}</th><td>${lido}${sinal}${valor}</td></tr>`;
    })
    .join('');
  return `<table class="recibo">${titulo ? `<caption>${titulo}</caption>` : ''}<tbody>${corpo}</tbody></table>`;
}

export function tabela(cabecalhos, linhas, o = {}) {
  const th = cabecalhos.map(c => `<th scope="col">${c}</th>`).join('');
  const tr = linhas
    .map(l => {
      const cls = l.classe ? ` class="${l.classe}"` : '';
      const cels = (l.celulas || l).map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('');
      return `<tr${cls}>${cels}</tr>`;
    })
    .join('');
  return `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="${esc(o.rotulo || o.legenda || 'Tabela')}"><table class="dados ${o.classe || ''}">${o.legenda ? `<caption>${o.legenda}</caption>` : ''}<thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

export function passo(titulo, valor, corpo, aberto = true) {
  return `<details class="passo"${aberto ? ' open' : ''}><summary><span class="passo-titulo">${titulo}</span>${valor ? `<span class="passo-valor">${valor}</span>` : ''}</summary><div class="passo-corpo">${corpo}</div></details>`;
}

/** Barra empilhada: para onde vai o dinheiro. partes: [{ rotulo, valor, classe }] */
export function barra(partes) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor), 0);
  if (total <= 0) return '';
  const itens = partes.filter(p => p.valor > 0);
  let x = 0;
  const faixas = itens
    .map(p => {
      const largura = (p.valor / total) * 100;
      const r = `<rect class="b-${p.classe}" x="${x.toFixed(2)}" y="0" width="${largura.toFixed(2)}" height="4"/>`;
      x += largura;
      return r;
    })
    .join('');
  const legenda = itens
    .map(p => `<li><i class="b-${p.classe}"></i>${p.rotulo}: <b>${brl(p.valor)}</b> (${pct(p.valor / total, 1)})</li>`)
    .join('');
  return `<svg class="barra" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">${faixas}</svg><ul class="barra-legenda">${legenda}</ul>`;
}

export function nota(html, classe = '') {
  return `<p class="nota ${classe}">${html}</p>`;
}

export function avisoProvisorio(t, secoes) {
  const lista = avisosProvisorios(t, secoes);
  if (!lista.length) return '';
  return `<div class="aviso aviso-provisorio" role="note"><strong>Tabela provisória de ${t.ano}.</strong> ${lista.map(a => esc(a.nota)).join(' ')}</div>`;
}

export function erro(msg) {
  return `<div class="aviso aviso-erro" role="alert">${esc(msg)}</div>`;
}

const faixaTxt = (de, ate) =>
  de === 0 ? `até ${brl(ate)}` : ate === null ? `acima de ${brl(de)}` : `de ${brl(de + 0.01)} a ${brl(ate)}`;

// ---------- blocos de INSS e IR ----------

export function blocoInss(inss, t, oQue = 'salário') {
  if (inss.base <= 0) return nota('Sem base para INSS.');
  const linhas = inss.faixas.map(f => [faixaTxt(f.de, f.ate), pct(f.aliquota), brl(f.fatia), brl(f.valor)]);
  linhas.push({
    classe: 'total',
    celulas: ['Total', pct(inss.aliquotaEfetiva, 2), brl(inss.baseCalculo), brl(inss.valor)],
  });
  let h = tabela(['Faixa do ' + oQue, 'Alíquota', 'Parte na faixa', 'INSS'], linhas, { rotulo: 'INSS por faixa' });
  if (inss.acimaDoTeto)
    h += nota(
      `O valor passa do teto do INSS de ${t.ano} (${brl(t.inss.teto)}). O que excede o teto não paga contribuição, por isso o desconto máximo é ${brl(inss.valor)}.`
    );
  else
    h += nota(
      'Cada alíquota vale só para a parte do valor que cai na faixa dela. A soma é feita antes de arredondar, por isso o total pode diferir em 1 centavo da soma das linhas.'
    );
  return h;
}

export function blocoIrrf(ir, t, o = {}) {
  const d = ir.deducoes;
  const oQue = o.oQue || 'salário';
  if (ir.rendimento <= 0) return nota('Sem base para Imposto de Renda.');
  let h = '';
  const linhasLegal = [
    [`Rendimento tributável (${oQue})`, brl(ir.rendimento), { tipo: 'mais' }],
    ['INSS', brl(d.inss), { tipo: 'menos' }],
  ];
  if (d.dependentes > 0)
    linhasLegal.push([
      `${d.dependentes} ${plural(d.dependentes, 'dependente', 'dependentes')}`,
      brl(d.valorDependentes),
      { tipo: 'menos', detalhe: `${brl(t.irrf.deducaoDependente)} cada` },
    ]);
  if (d.pensao > 0) linhasLegal.push(['Pensão alimentícia', brl(d.pensao), { tipo: 'menos' }]);
  if (d.outras > 0) linhasLegal.push(['Outras deduções', brl(d.outras), { tipo: 'menos' }]);
  linhasLegal.push(
    ['Base com deduções legais', brl(ir.legal.base), { tipo: 'total' }],
    ['Imposto por esse caminho', brl(ir.legal.valor), { tipo: 'info' }]
  );
  const linhasSimp = [
    [`Rendimento tributável (${oQue})`, brl(ir.rendimento), { tipo: 'mais' }],
    ['Desconto simplificado', brl(ir.descontoSimplificado), { tipo: 'menos', detalhe: 'fixo, no lugar das deduções' }],
    ['Base com desconto simplificado', brl(ir.simplificado.base), { tipo: 'total' }],
    ['Imposto por esse caminho', brl(ir.simplificado.valor), { tipo: 'info' }],
  ];
  h += `<div class="lado-a-lado"><div class="${ir.metodo === 'legal' ? 'escolhido' : ''}">${recibo('Caminho A: deduções legais' + (ir.metodo === 'legal' ? ' ✓' : ''), linhasLegal)}</div><div class="${ir.metodo === 'simplificado' ? 'escolhido' : ''}">${recibo('Caminho B: desconto simplificado' + (ir.metodo === 'simplificado' ? ' ✓' : ''), linhasSimp)}</div></div>`;
  if (ir.legal.valor === ir.simplificado.valor) h += nota('Os dois caminhos dão o mesmo imposto.');
  else
    h += nota(
      `A fonte pagadora usa o caminho que dá <strong>menos imposto</strong>: aqui, ${ir.metodo === 'legal' ? 'as deduções legais' : 'o desconto simplificado'}.`
    );

  if (ir.impostoAntesDaReducao > 0 || ir.base > t.irrf.faixas[0].ate) {
    h += `<p class="conta"><span>${brl(ir.base)} × ${pct(ir.aliquota)} − ${brl(ir.deduzir)}</span> <b>= ${brl(ir.impostoAntesDaReducao)}</b></p>`;
    h += nota(
      `A base de ${brl(ir.base)} cai na ${ir.faixa}ª faixa da tabela mensal: alíquota de ${pct(ir.aliquota)} e parcela a deduzir de ${brl(ir.deduzir)}.`
    );
  } else {
    h += nota(
      `A base de ${brl(ir.base)} fica dentro da faixa isenta da tabela mensal (até ${brl(t.irrf.faixas[0].ate)}): imposto zero já pela tabela.`
    );
  }
  const r = t.irrf.reducao;
  if (r && ir.impostoAntesDaReducao > 0) {
    if (ir.reducao.tipo === 'total') {
      h += nota(
        `<strong>Redução da Lei 15.270/2025:</strong> como o rendimento do mês (${brl(ir.rendimento)}) não passa de ${brl(r.limiteIsencao)}, o imposto de ${brl(ir.impostoAntesDaReducao)} é reduzido em ${brl(ir.reducao.valor)} e fica <strong>zerado</strong>.`,
        'destaque'
      );
    } else if (ir.reducao.tipo === 'parcial') {
      h += `<p class="conta"><span>Redução: ${brl(r.constante)} − (${num(r.coeficiente, 6)} × ${brl(ir.rendimento)})</span> <b>= ${brl(ir.reducao.teorica)}</b></p>`;
      h += nota(
        `<strong>Redução parcial da Lei 15.270/2025:</strong> rendimento entre ${brl(r.limiteIsencao)} e ${brl(r.limiteParcial)} tem um abatimento que vai diminuindo até zerar. Imposto final: ${brl(ir.impostoAntesDaReducao)} − ${brl(ir.reducao.valor)} = <strong>${brl(ir.valor)}</strong>.`,
        'destaque'
      );
    } else if (ir.rendimento <= r.limiteParcial) {
      h += nota('Neste cálculo a redução da Lei 15.270/2025 não foi aplicada.');
    } else {
      h += nota(
        `Rendimento acima de ${brl(r.limiteParcial)} não tem a redução da Lei 15.270/2025: vale o imposto cheio da tabela.`
      );
    }
  }
  return h;
}

// ---------- salário líquido ----------

function reciboSalario(r) {
  return recibo('Resumo do mês', [
    ['Salário bruto', brl(r.bruto), { tipo: 'mais' }],
    ['INSS', brl(r.inss.valor), { tipo: 'menos', detalhe: pct(r.inss.aliquotaEfetiva, 2) + ' efetivo' }],
    [
      'Imposto de Renda (IRRF)',
      brl(r.irrf.valor),
      { tipo: 'menos', detalhe: r.irrf.valor > 0 ? pct(r.irrf.aliquotaEfetiva, 2) + ' efetivo' : 'isento' },
    ],
    r.pensao > 0 && ['Pensão alimentícia', brl(r.pensao), { tipo: 'menos' }],
    r.outrosDescontos > 0 && ['Outros descontos', brl(r.outrosDescontos), { tipo: 'menos' }],
    ['Salário líquido', brl(r.liquido), { tipo: 'total' }],
  ]);
}

export function mostraSalarioLiquido(r, t) {
  if (r.bruto <= 0) return erro('Informe o salário bruto para ver a conta.');
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(
    `Salário líquido em ${t.ano}`,
    brl(r.liquido),
    `de ${brl(r.bruto)} brutos · INSS e IR levam ${pct(r.aliquotaEfetiva, 2)}`
  );
  h += barra([
    { rotulo: 'Líquido', valor: r.liquido, classe: 'liq' },
    { rotulo: 'INSS', valor: r.inss.valor, classe: 'inss' },
    { rotulo: 'IR', valor: r.irrf.valor, classe: 'ir' },
    { rotulo: 'Outros', valor: r.pensao + r.outrosDescontos, classe: 'outros' },
  ]);
  h += reciboSalario(r);
  h += passo('1. INSS', brl(r.inss.valor), blocoInss(r.inss, t));
  h += passo('2. Imposto de Renda na fonte', brl(r.irrf.valor), blocoIrrf(r.irrf, t));
  h += passo(
    '3. Fora do holerite: FGTS',
    brl(r.fgts),
    nota(
      `A empresa deposita ${pct(t.fgts.aliquota)} do bruto na sua conta do FGTS: <strong>${brl(r.fgts)}</strong> por mês. Esse valor não é descontado do salário.`
    ),
    false
  );
  return h;
}

export function mostraSalarioBruto(r, t) {
  if (r.alvo <= 0) return erro('Informe o salário líquido que você quer receber.');
  const d = r.detalhe;
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(`Salário bruto necessário em ${t.ano}`, brl(r.bruto), `para receber ${brl(d.liquido)} líquidos por mês`);
  h += reciboSalario(d);
  if (!r.exato)
    h += nota(
      `Por causa do arredondamento em centavos, o bruto mais próximo dá ${brl(d.liquido)} líquidos (diferença de ${brl(Math.abs(r.diferenca))}).`
    );
  h += nota(
    'A conta é feita ao contrário: o site testa valores de bruto até achar o menor que, depois de INSS e IR, chega ao líquido pedido.'
  );
  h += passo('1. INSS sobre o bruto encontrado', brl(d.inss.valor), blocoInss(d.inss, t));
  h += passo('2. Imposto de Renda na fonte', brl(d.irrf.valor), blocoIrrf(d.irrf, t));
  return h;
}

// ---------- 13º ----------

export function mostraDecimo(r, t) {
  if (r.base <= 0) return erro('Informe o salário bruto.');
  if (r.meses <= 0) return erro('Informe quantos meses você trabalhou no ano (de 1 a 12).');
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(
    `13º salário líquido em ${t.ano}`,
    brl(r.liquido),
    `${r.meses}/12 de ${brl(r.base)} = ${brl(r.bruto)} brutos`
  );
  h += recibo('As duas parcelas', [
    ['13º bruto', brl(r.bruto), { tipo: 'mais', detalhe: `${r.meses}/12 avos` }],
    ['1ª parcela (até 30 de novembro)', brl(r.primeira), { tipo: 'info', detalhe: 'metade, sem descontos' }],
    ['INSS', brl(r.inss.valor), { tipo: 'menos' }],
    [
      'Imposto de Renda',
      brl(r.irrf.valor),
      { tipo: 'menos', detalhe: r.irrf.valor > 0 ? 'só na 2ª parcela' : 'isento' },
    ],
    r.pensao > 0 && ['Pensão alimentícia', brl(r.pensao), { tipo: 'menos' }],
    ['2ª parcela (até 20 de dezembro)', brl(r.segunda), { tipo: 'info', detalhe: 'bruto − 1ª parcela − descontos' }],
    ['Total líquido das duas parcelas', brl(r.liquido), { tipo: 'total' }],
  ]);
  if (r.media > 0) h += nota(`A base inclui ${brl(r.media)} de média de horas extras, comissões ou adicionais.`);
  h += passo(
    '1. INSS do 13º',
    brl(r.inss.valor),
    blocoInss(r.inss, t, '13º') +
      nota('O INSS do 13º é calculado separado do salário de dezembro, sobre o valor cheio do 13º.')
  );
  h += passo(
    '2. Imposto de Renda do 13º',
    brl(r.irrf.valor),
    blocoIrrf(r.irrf, t, { oQue: '13º' }) +
      nota(
        'O IR do 13º é "exclusivo na fonte": é calculado sozinho, sem somar com o salário, e não entra no ajuste da declaração anual.'
      )
  );
  return h;
}

// ---------- férias ----------

export function mostraFerias(r, t) {
  if (r.base <= 0) return erro('Informe o salário bruto.');
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(
    `Valor líquido das férias em ${t.ano}`,
    brl(r.liquido),
    `${r.dias} dias de descanso${r.abonoDias ? ` + ${r.abonoDias} dias vendidos` : ''}${r.adiantamento13 ? ' + adiantamento do 13º' : ''}`
  );
  h += recibo('Recibo de férias', [
    [`Férias (${r.dias} dias)`, brl(r.valorFerias), { tipo: 'mais', detalhe: `${brl(r.base)} ÷ 30 × ${r.dias}` }],
    ['1/3 constitucional', brl(r.terco), { tipo: 'mais' }],
    r.abonoDias > 0 && [
      `Abono pecuniário (${r.abonoDias} dias vendidos)`,
      brl(r.abono),
      { tipo: 'mais', detalhe: 'isento de INSS e IR' },
    ],
    r.abonoDias > 0 && ['1/3 sobre o abono', brl(r.tercoAbono), { tipo: 'mais', detalhe: 'isento' }],
    r.adiantamento13 > 0 && [
      'Adiantamento da 1ª parcela do 13º',
      brl(r.adiantamento13),
      { tipo: 'mais', detalhe: 'metade do salário, sem desconto' },
    ],
    ['INSS', brl(r.inss.valor), { tipo: 'menos', detalhe: `sobre ${brl(r.tributavel)}` }],
    ['Imposto de Renda', brl(r.irrf.valor), { tipo: 'menos', detalhe: r.irrf.valor > 0 ? '' : 'isento' }],
    r.pensao > 0 && ['Pensão alimentícia', brl(r.pensao), { tipo: 'menos' }],
    ['Líquido a receber', brl(r.liquido), { tipo: 'total' }],
  ]);
  h += nota(
    'O pagamento deve cair até 2 dias antes do início das férias. No mês da volta, o salário vem menor, porque os dias de férias já foram pagos adiantados.'
  );
  h += passo('1. INSS das férias', brl(r.inss.valor), blocoInss(r.inss, t, 'valor'));
  h += passo(
    '2. Imposto de Renda das férias',
    brl(r.irrf.valor),
    blocoIrrf(r.irrf, t, { oQue: 'férias + 1/3' }) +
      nota(
        'O IR das férias é calculado separado do salário do mês. Aplicamos aqui a redução da Lei 15.270/2025 sobre o valor das férias, que é a leitura adotada pelos sistemas de folha; a Receita não publicou orientação específica para férias.'
      )
  );
  return h;
}

// ---------- rescisão ----------

export function mostraRescisao(r, t) {
  if (r.erro) return erro(r.erro);
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  const tempo = `${r.tempo.anos} ${plural(r.tempo.anos, 'ano', 'anos')} e ${r.tempo.meses % 12} ${plural(r.tempo.meses % 12, 'mês', 'meses')} de casa`;
  h += topo(
    `Rescisão líquida · ${TIPOS_RESCISAO[r.tipo]}`,
    brl(r.liquido),
    `${tempo} · de ${formataData(r.datas.admissao)} a ${formataData(r.datas.saida)}`
  );
  const verbas = r.verbas.map(v => [v.rotulo, brl(v.valor), { tipo: 'mais', detalhe: v.detalhe }]);
  const descontos = r.descontos.map(v => [v.rotulo, brl(v.valor), { tipo: 'menos', detalhe: v.detalhe }]);
  h += recibo('Verbas rescisórias (o que a empresa paga)', [
    ...verbas,
    ['Total bruto', brl(r.totalVerbas), { tipo: 'total' }],
  ]);
  h += recibo('Descontos', [
    ...(descontos.length ? descontos : [['Sem descontos', brl(0), { tipo: 'info' }]]),
    ['Total de descontos', brl(r.totalDescontos), { tipo: 'total' }],
  ]);
  h += recibo('', [['Líquido da rescisão', brl(r.liquido), { tipo: 'total' }]]);

  // aviso prévio
  if (r.avisoPrevio.dias > 0) {
    let txt = `Aviso prévio de <strong>${r.avisoPrevio.dias} dias</strong>`;
    if (r.tipo !== 'pedido-demissao')
      txt += ` (${t.avisoPrevio.diasBase} + ${t.avisoPrevio.diasPorAno} por ano completo: ${r.tempo.anos} ${plural(r.tempo.anos, 'ano', 'anos')})`;
    txt += ` — ${esc(TIPOS_AVISO[r.aviso].toLowerCase())}.`;
    if (r.avisoPrevio.diasProjecao > 0)
      txt += ` O contrato é projetado até <strong>${formataData(r.datas.projetada)}</strong>, e esse tempo conta para 13º e férias.`;
    h += nota(txt);
  }

  // FGTS
  const f = r.fgts;
  const linhasFgts = [
    [
      f.estimado ? 'Saldo estimado antes da rescisão' : 'Saldo informado antes da rescisão',
      brl(f.saldoAnterior),
      {
        tipo: 'mais',
        detalhe: f.estimado
          ? `${pct(t.fgts.aliquota)} do salário atual por mês anterior ao da saída, com 13º, sem juros`
          : '',
      },
    ],
    [
      'Depósito sobre as verbas da rescisão',
      brl(f.depositoRescisao),
      { tipo: 'mais', detalhe: `${pct(t.fgts.aliquota)} de ${brl(f.baseRescisao)}` },
    ],
    ['Saldo para fins de multa', brl(f.baseMulta), { tipo: 'total' }],
  ];
  if (f.percentualMulta > 0) linhasFgts.push([`Multa de ${pct(f.percentualMulta)}`, brl(f.multa), { tipo: 'mais' }]);
  linhasFgts.push([
    f.percentualSaque > 0
      ? `Você pode sacar (${pct(f.percentualSaque)} do saldo${f.multa ? ' + multa' : ''})`
      : 'Saque do FGTS',
    f.percentualSaque > 0 ? brl(f.totalSaque) : 'não liberado',
    { tipo: 'total' },
  ]);
  let corpoFgts = recibo('FGTS (depositado na Caixa, fora do termo de rescisão)', linhasFgts);
  if (f.estimado)
    corpoFgts += nota(
      'Você não informou o saldo do FGTS, então estimamos. Para a conta certa, veja o saldo no aplicativo FGTS e informe no campo "Saldo do FGTS".'
    );
  if (f.percentualSaque > 0)
    corpoFgts += nota('Quem optou pelo saque-aniversário não saca o saldo na demissão: recebe só a multa.');
  if (f.percentualSaque === 0)
    corpoFgts += nota(
      'Neste tipo de desligamento o saldo fica na conta e não há multa. O dinheiro continua seu e pode ser sacado em outras situações previstas em lei (casa própria, aposentadoria, 3 anos sem carteira assinada etc.).'
    );
  h += passo('FGTS e multa', f.percentualSaque > 0 ? brl(f.totalSaque) : '', corpoFgts);

  if (r.totalGeral !== r.liquido)
    h += recibo('', [['Rescisão líquida + FGTS que você pode sacar', brl(r.totalGeral), { tipo: 'total' }]]);

  h += passo('INSS sobre o saldo de salário', brl(r.inssSaldo.valor), blocoInss(r.inssSaldo, t, 'saldo'), false);
  if (r.inss13.base > 0) h += passo('INSS sobre o 13º', brl(r.inss13.valor), blocoInss(r.inss13, t, '13º'), false);
  h += passo(
    'Imposto de Renda sobre o saldo de salário',
    brl(r.irSaldo.valor),
    blocoIrrf(r.irSaldo, t, { oQue: 'saldo de salário' }),
    false
  );
  if (r.ir13.rendimento > 0)
    h += passo('Imposto de Renda sobre o 13º', brl(r.ir13.valor), blocoIrrf(r.ir13, t, { oQue: '13º' }), false);
  h += nota(
    'Aviso prévio indenizado e férias indenizadas (vencidas, proporcionais e o 1/3) não têm desconto de INSS nem de IR. O aviso indenizado entra na base do FGTS.'
  );
  h += nota(
    r.seguroDesemprego
      ? 'Este tipo de desligamento <strong>dá direito ao seguro-desemprego</strong>, se você cumprir o tempo mínimo de trabalho.'
      : 'Este tipo de desligamento <strong>não dá direito ao seguro-desemprego</strong>.'
  );
  for (const a of r.alertas) h += `<div class="aviso" role="note">${esc(a)}</div>`;
  return h;
}

// ---------- hora extra e adicional noturno ----------

export function mostraHoraExtra(r, t) {
  if (r.salario <= 0) return erro('Informe o salário bruto.');
  let h = topo(
    'Total de horas extras com DSR',
    brl(r.total),
    `hora normal de ${brl(r.valorHora)} (salário ÷ ${num(r.divisor, 0)})`
  );
  h += recibo('Conta', [
    ['Valor da hora normal', brl(r.valorHora), { tipo: 'info', detalhe: `${brl(r.salario)} ÷ ${num(r.divisor, 0)}` }],
    r.horas50 > 0 && [
      `${num(r.horas50, 2)} h com ${pct(r.adicional50)}`,
      brl(r.total50),
      { tipo: 'mais', detalhe: `${brl(r.valorHora50)} por hora` },
    ],
    r.horas100 > 0 && [
      `${num(r.horas100, 2)} h com ${pct(r.adicional100)}`,
      brl(r.total100),
      { tipo: 'mais', detalhe: `${brl(r.valorHora100)} por hora` },
    ],
    [
      'Reflexo no descanso semanal (DSR)',
      brl(r.dsr),
      {
        tipo: 'mais',
        detalhe:
          r.dsrMetodo === 'sexto'
            ? `1/${t.trabalho.dsrDivisorSemanal} das horas extras`
            : `${brl(r.totalHoras)} ÷ ${num(r.diasUteis, 0)} dias úteis × ${num(r.diasDescanso, 0)} descansos`,
      },
    ],
    ['Total a receber pelas horas extras', brl(r.total), { tipo: 'total' }],
    ['Salário + horas extras (bruto)', brl(r.salarioComExtras), { tipo: 'info' }],
  ]);
  h += nota(
    'O valor é bruto: horas extras e DSR entram na base do INSS, do IR e do FGTS. Para ver o líquido, some ao salário e use a calculadora de salário líquido.'
  );
  return h;
}

export function mostraAdicionalNoturno(r, t) {
  if (r.salario <= 0) return erro('Informe o salário bruto.');
  let h = topo('Adicional noturno com DSR', brl(r.total), `${pct(r.percentual)} sobre a hora de ${brl(r.valorHora)}`);
  h += recibo('Conta', [
    ['Valor da hora normal', brl(r.valorHora), { tipo: 'info', detalhe: `${brl(r.salario)} ÷ ${num(r.divisor, 0)}` }],
    ['Horas noturnas no relógio', num(r.horasRelogio, 2) + ' h', { tipo: 'info', detalhe: 'entre 22h e 5h' }],
    [
      'Horas noturnas pagas',
      num(r.horasPagas, 2) + ' h',
      {
        tipo: 'info',
        detalhe: r.fator > 1 ? `hora reduzida: × 60 ÷ ${num(t.trabalho.minutosHoraNoturna, 1)}` : 'sem hora reduzida',
      },
    ],
    [
      `Adicional de ${pct(r.percentual)}`,
      brl(r.adicional),
      { tipo: 'mais', detalhe: `${brl(r.valorAdicionalHora)} por hora paga` },
    ],
    [
      'Reflexo no descanso semanal (DSR)',
      brl(r.dsr),
      {
        tipo: 'mais',
        detalhe:
          r.dsrMetodo === 'sexto'
            ? `1/${t.trabalho.dsrDivisorSemanal} do adicional`
            : `÷ ${num(r.diasUteis, 0)} dias úteis × ${num(r.diasDescanso, 0)} descansos`,
      },
    ],
    ['Total do adicional noturno', brl(r.total), { tipo: 'total' }],
    ['Salário + adicional (bruto)', brl(r.salarioComAdicional), { tipo: 'info' }],
  ]);
  h += nota(
    'Regra do trabalhador urbano (CLT, art. 73). No trabalho rural o adicional é de 25% e o horário noturno é outro; convenções coletivas podem prever percentuais maiores.'
  );
  return h;
}

export function mostraValorHora(r, t) {
  if (r.salario <= 0) return erro('Informe o salário bruto.');
  let h = topo(
    'Valor da sua hora de trabalho',
    brl(r.valorHora),
    `${brl(r.salario)} ÷ ${num(r.divisor, 0)} horas por mês`
  );
  h += recibo('Detalhes', [
    [
      'Divisor mensal',
      num(r.divisor, 0) + ' h',
      { tipo: 'info', detalhe: `${num(r.horasSemana, 0)} h por semana × ${t.trabalho.semanasPorMesDivisor}` },
    ],
    ['Valor da hora', brl(r.valorHora), { tipo: 'total' }],
    ['Valor do minuto', 'R$\u00a0' + num(r.valorMinuto, 4), { tipo: 'info' }],
    [
      'Valor do dia (salário ÷ 30)',
      brl(r.valorDia),
      { tipo: 'info', detalhe: 'usado em saldo de salário, férias e faltas' },
    ],
    [`Valor de um dia trabalhado (${num(r.horasPorDia, 2)} h)`, brl(r.valorDiaTrabalhado), { tipo: 'info' }],
    [`Hora extra com ${pct(t.trabalho.adicionalHoraExtra)}`, brl(r.valorHoraExtra50), { tipo: 'info' }],
    [`Hora extra com ${pct(t.trabalho.adicionalHoraExtra100)}`, brl(r.valorHoraExtra100), { tipo: 'info' }],
  ]);
  return h;
}

// ---------- FGTS ----------

export function mostraFgts(r, t) {
  if (r.salario <= 0 && r.saldoInicial <= 0) return erro('Informe o salário bruto.');
  let h = topo(
    'Saldo estimado do FGTS',
    brl(r.saldo),
    `depósito mensal de ${brl(r.depositoMensal)} (${pct(r.aliquota)} do salário)`
  );
  h += recibo(`Em ${r.meses} ${plural(r.meses, 'mês', 'meses')}`, [
    r.saldoInicial > 0 && ['Saldo que você já tinha', brl(r.saldoInicial), { tipo: 'mais' }],
    [
      'Depósitos da empresa',
      brl(r.depositado),
      {
        tipo: 'mais',
        detalhe: r.extraAnual > 0 ? `inclui ${brl(r.extraAnual)} por ano sobre 13º e 1/3 de férias` : '',
      },
    ],
    ['Rendimento estimado', brl(r.rendimento), { tipo: 'mais', detalhe: `${pct(r.taxaAnual, 2)} ao ano` }],
    ['Saldo estimado', brl(r.saldo), { tipo: 'total' }],
  ]);
  h += recibo('Se você sair da empresa com esse saldo', [
    [`Multa de ${pct(t.fgts.multaSemJustaCausa)} (demissão sem justa causa)`, brl(r.multa40), { tipo: 'info' }],
    [
      `Multa de ${pct(t.fgts.multaAcordo)} (acordo do art. 484-A)`,
      brl(r.multa20),
      { tipo: 'info', detalhe: `e saque de ${pct(t.fgts.saqueAcordo)} do saldo: ${brl(r.saqueAcordo)}` },
    ],
    [
      'Saque-aniversário (uma vez por ano)',
      brl(r.saqueAniversario.valor),
      { tipo: 'info', detalhe: `${pct(r.saqueAniversario.aliquota)} do saldo + ${brl(r.saqueAniversario.adicional)}` },
    ],
  ]);
  if (r.anos.length > 1)
    h += passo(
      'Evolução ano a ano',
      '',
      tabela(
        ['Ano', 'Depositado', 'Rendimento', 'Saldo'],
        r.anos.map(a => [`${a.ano}º`, brl(a.depositado), brl(a.rendimento), brl(a.saldo)]),
        { rotulo: 'Evolução do FGTS' }
      ),
      false
    );
  h += nota(
    'Estimativa com o salário fixo. O saldo real depende do salário de cada mês, da TR e da distribuição anual de lucros do fundo. O valor exato está no aplicativo FGTS, da Caixa.'
  );
  return h;
}

// ---------- seguro-desemprego ----------

export function mostraSeguro(r, t) {
  if (r.media <= 0) return erro('Informe pelo menos um dos últimos salários.');
  let h = avisoProvisorio(t, ['seguroDesemprego']);
  const sd = t.seguroDesemprego;
  if (!r.temDireito) {
    h += topo(
      'Seguro-desemprego',
      'Sem direito por tempo de trabalho',
      `é preciso ter pelo menos ${r.carencia} meses trabalhados na ${r.solicitacao === 3 ? '3ª solicitação ou seguintes' : r.solicitacao + 'ª solicitação'}; você informou ${r.meses}`
    );
  } else {
    h += topo(`Seguro-desemprego em ${t.ano}`, `${r.parcelas} parcelas de ${brl(r.valor)}`, `total de ${brl(r.total)}`);
  }
  const p = r.parcela;
  const [f1, f2] = sd.faixas;
  let conta;
  if (p.piso) conta = `A conta pela tabela daria menos que o salário mínimo, então vale o piso de ${brl(sd.minimo)}.`;
  else if (p.faixa === 1)
    conta = `Média de até ${brl(f1.ate)}: ${brl(r.media)} × ${num(f1.fator, 1)} = ${brl(p.calculado)}.`;
  else if (p.faixa === 2)
    conta = `Média entre ${brl(f1.ate + 0.01)} e ${brl(f2.ate)}: (${brl(r.media)} − ${brl(f1.ate)}) × ${num(f2.fator, 1)} + ${brl(f2.soma)} = ${brl(p.calculado)}.`;
  else conta = `Média acima de ${brl(f2.ate)}: parcela fixa no teto de ${brl(sd.maximo)}.`;
  h += recibo('Conta da parcela', [
    [
      'Média dos salários informados',
      brl(r.media),
      { tipo: 'info', detalhe: `${r.salarios.length} ${plural(r.salarios.length, 'salário', 'salários')}` },
    ],
    ['Valor pela tabela', brl(p.calculado), { tipo: 'info' }],
    [
      'Valor pago por parcela',
      brl(p.valor),
      {
        tipo: 'total',
        detalhe: sd.arredondaParaCima && p.valor !== p.calculado ? 'centavos arredondados para cima' : '',
      },
    ],
  ]);
  h += nota(conta);
  h += tabela(
    ['Solicitação', 'Meses trabalhados', 'Parcelas'],
    Object.entries(sd.parcelas).flatMap(([s, regras]) =>
      regras.map((x, i) => ({
        classe:
          Number(s) === r.solicitacao &&
          r.meses >= x.minMeses &&
          (i === regras.length - 1 || r.meses < regras[i + 1].minMeses)
            ? 'total'
            : '',
        celulas: [
          s === '3' ? '3ª em diante' : s + 'ª',
          i === regras.length - 1 ? `${x.minMeses} ou mais` : `${x.minMeses} a ${regras[i + 1].minMeses - 1}`,
          String(x.parcelas),
        ],
      }))
    ),
    { legenda: 'Número de parcelas (Lei 7.998/1990)', rotulo: 'Número de parcelas' }
  );
  h += nota(
    'Tem direito quem foi dispensado sem justa causa, não tem outra renda própria e não recebe benefício do INSS (exceto pensão por morte e auxílio-acidente). O pedido pode ser feito do 7º ao 120º dia depois da demissão, pelo aplicativo Carteira de Trabalho Digital ou pelo gov.br.'
  );
  return h;
}

// ---------- INSS e IRRF isolados ----------

export function mostraInss(r, t) {
  let h = avisoProvisorio(t, ['inss']);
  if (r.plano === 'empregado') {
    const i = r.resultado;
    if (i.base <= 0) return erro('Informe o salário bruto.');
    h += topo(
      `Desconto do INSS em ${t.ano}`,
      brl(i.valor),
      `${pct(i.aliquotaEfetiva, 2)} de ${brl(i.base)} (alíquota efetiva)`
    );
    h += blocoInss(i, t);
    return h;
  }
  const c = r.resultado;
  h += topo(
    `Contribuição ao INSS em ${t.ano}`,
    brl(c.valor),
    `${pct(c.aliquota)} sobre ${brl(c.baseCalculo)}${c.codigo ? ` · código de pagamento ${c.codigo}` : ''}`
  );
  h += recibo(esc(PLANOS_INSS[c.plano]), [
    ['Valor informado', brl(c.base), { tipo: 'info' }],
    [
      'Base de cálculo',
      brl(c.baseCalculo),
      {
        tipo: 'info',
        detalhe:
          c.observacao === 'sobre-o-minimo'
            ? 'sempre o salário mínimo neste plano'
            : c.observacao === 'abaixo-do-minimo'
              ? 'não pode ser menor que o salário mínimo'
              : c.observacao === 'acima-do-teto'
                ? 'limitada ao teto do INSS'
                : '',
      },
    ],
    ['Alíquota', pct(c.aliquota), { tipo: 'info' }],
    ['Contribuição do mês', brl(c.valor), { tipo: 'total' }],
  ]);
  const ci = t.inss.contribuinteIndividual;
  h += tabela(
    ['Plano', 'Alíquota', 'Sobre', 'Valor em ' + t.ano],
    [
      [
        'Normal (individual ou facultativo)',
        pct(ci.aliquotaNormal),
        `de ${brl(t.salarioMinimo.mensal)} a ${brl(t.inss.teto)}`,
        `${brl(t.salarioMinimo.mensal * ci.aliquotaNormal)} a ${brl(t.inss.teto * ci.aliquotaNormal)}`,
      ],
      [
        'Simplificado',
        pct(ci.aliquotaSimplificada),
        'salário mínimo',
        brl(t.salarioMinimo.mensal * ci.aliquotaSimplificada),
      ],
      [
        'Facultativo de baixa renda e MEI',
        pct(ci.aliquotaBaixaRenda),
        'salário mínimo',
        brl(t.salarioMinimo.mensal * ci.aliquotaBaixaRenda),
      ],
    ],
    { legenda: 'Planos para quem paga por conta própria', rotulo: 'Planos de contribuição' }
  );
  h += nota(
    'Os planos simplificado e de baixa renda dão direito a aposentadoria por idade no valor de um salário mínimo, mas não contam para aposentadoria por tempo de contribuição, a menos que você complemente a diferença depois.'
  );
  return h;
}

export function mostraIrrf(r, t) {
  if (r.rendimento <= 0) return erro('Informe o rendimento bruto do mês.');
  let h = avisoProvisorio(t, ['irrf']);
  h += topo(
    `Imposto de Renda na fonte em ${t.ano}`,
    brl(r.valor),
    r.valor > 0
      ? `${pct(r.aliquotaEfetiva, 2)} de ${brl(r.rendimento)} (alíquota efetiva)`
      : `isento com rendimento de ${brl(r.rendimento)}`
  );
  h += blocoIrrf(r, t, { oQue: 'rendimento' });
  h += tabela(
    ['Base de cálculo mensal', 'Alíquota', 'Parcela a deduzir'],
    t.irrf.faixas.map((f, i, a) => ({
      classe: i + 1 === r.faixa ? 'total' : '',
      celulas: [
        faixaTxt(i === 0 ? 0 : a[i - 1].ate, f.ate),
        f.aliquota ? pct(f.aliquota) : 'isento',
        f.deduzir ? brl(f.deduzir) : '—',
      ],
    })),
    { legenda: `Tabela progressiva mensal de ${t.ano}`, rotulo: 'Tabela progressiva mensal' }
  );
  return h;
}

// ---------- CLT x PJ ----------

function nomeEstrategia(c) {
  if (c.estrategia === 'fator-r')
    return `Pró-labore de ${brl(c.proLabore)} (28% do faturamento) para ficar no Anexo III`;
  if (c.estrategia === 'pro-labore-minimo') return `Pró-labore de um salário mínimo, no Anexo V`;
  if (c.estrategia === 'anexo-iii') return `Atividade do Anexo III, pró-labore de ${brl(c.proLabore)}`;
  return `Pró-labore informado de ${brl(c.proLabore)} → Anexo ${c.anexo}`;
}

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
  h += `<div class="lado-a-lado"><div class="${r.vencedor === 'clt' ? 'escolhido' : ''}">${recibo(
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
  h += nota(
    `<strong>Ponto de equilíbrio:</strong> para empatar com esse pacote CLT, o PJ precisaria faturar cerca de <strong>${brlCurto(r.faturamentoEquivalente)} por mês</strong> (${num(r.razaoEquivalente, 2)} vezes o salário bruto), com os mesmos custos informados.`,
    'destaque'
  );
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
  h += passo('Como o imposto do PJ foi calculado', brl(p.dasMensal) + ' de DAS/mês', corpo);
  h += `<div class="aviso" role="note"><strong>O que esta comparação simplifica:</strong><ul>
<li>PJ aqui é empresa de um sócio no Simples Nacional, prestando serviços. MEI, Lucro Presumido e atividades do Anexo IV têm outra conta.</li>
<li>O lado CLT não inclui multa de 40% do FGTS, aviso prévio nem seguro-desemprego, que só existem numa demissão, nem benefícios que você não informou.</li>
<li>O PJ contribui para o INSS sobre o pró-labore; se ele for menor que o salário CLT, a aposentadoria e os auxílios também serão menores.</li>
<li>PJ não recebe quando não trabalha: férias, feriados prolongados, doença. Use o campo "meses faturados por ano" para simular.</li>
<li>Faturamento constante nos 12 meses, sem ISS retido diferente, sem estado ou município com regra própria.</li>
<li>Trabalhar como PJ com subordinação, horário e exclusividade pode ser vínculo de emprego disfarçado. Esta conta não avalia isso.</li></ul></div>`;
  return h;
}

// ---------- MEI ----------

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

// ---------- finanças ----------

export function mostraJuros(r) {
  if (r.meses <= 0) return erro('Informe o prazo.');
  let h = topo(
    'Valor final',
    brl(r.montante),
    `em ${r.meses} ${plural(r.meses, 'mês', 'meses')}, a ${pct(r.taxaMensal, 4)} ao mês (${pct(r.taxaAnual, 2)} ao ano)`
  );
  h += barra([
    { rotulo: 'Você investiu', valor: r.investido, classe: 'liq' },
    { rotulo: 'Juros', valor: r.juros, classe: 'inss' },
  ]);
  h += recibo('Resumo', [
    ['Valor inicial', brl(r.inicial), { tipo: 'mais' }],
    ['Aportes mensais', brl(r.investido - r.inicial), { tipo: 'mais', detalhe: `${brl(r.aporte)} × ${r.meses}` }],
    ['Juros ganhos', brl(r.juros), { tipo: 'mais' }],
    ['Valor final', brl(r.montante), { tipo: 'total' }],
  ]);
  h += passo(
    'Evolução',
    '',
    tabela(
      ['Mês', 'Total investido', 'Juros acumulados', 'Saldo'],
      r.anos.map(a => [String(a.mes), brl(a.investido), brl(a.juros), brl(a.saldo)]),
      { rotulo: 'Evolução do investimento' }
    )
  );
  h += nota(
    'Conta sem imposto e sem inflação, com aporte no fim de cada mês. Em investimentos reais há Imposto de Renda sobre o rendimento na maioria dos casos, e a taxa varia.'
  );
  return h;
}

function linhasFin(s, todas) {
  const l = s.linhas;
  const escolhidas = todas || l.length <= 24 ? l : [...l.slice(0, 12), null, ...l.slice(-3)];
  return escolhidas.map(x =>
    x ? [String(x.n), brl(x.parcela), brl(x.juros), brl(x.amortizacao), brl(x.saldo)] : ['…', '…', '…', '…', '…']
  );
}

export function mostraFinanciamento(r) {
  const { price, sac } = r;
  if (price.valor <= 0) return erro('Informe o valor financiado.');
  let h = topo(
    'Price × SAC',
    `SAC paga ${brl(Math.abs(r.economiaSac))} a menos de juros`,
    `${brl(price.valor)} em ${price.meses} meses a ${pct(price.taxaMensal, 4)} ao mês`
  );
  h += tabela(
    ['', 'Price', 'SAC'],
    [
      ['Primeira parcela', brl(price.primeira), brl(sac.primeira)],
      ['Última parcela', brl(price.ultima), brl(sac.ultima)],
      ['Total de juros', brl(price.totalJuros), brl(sac.totalJuros)],
      { classe: 'total', celulas: ['Total pago', brl(price.totalPago), brl(sac.totalPago)] },
    ],
    { rotulo: 'Comparação Price e SAC' }
  );
  h += nota(
    `Na Price a parcela é sempre igual (${brl(price.primeira)}). No SAC a amortização é constante: começa ${brl(Math.abs(r.diferencaPrimeira))} mais cara e vai caindo todo mês.`
  );
  const cab = ['Nº', 'Parcela', 'Juros', 'Amortização', 'Saldo devedor'];
  h += passo('Parcelas na tabela Price', '', tabela(cab, linhasFin(price), { rotulo: 'Parcelas Price' }), false);
  h += passo('Parcelas no SAC', '', tabela(cab, linhasFin(sac), { rotulo: 'Parcelas SAC' }), false);
  h += nota(
    'Conta só com juros. Financiamentos reais também cobram seguros, tarifas e, no imobiliário, correção do saldo (TR, IPCA ou poupança). Compare sempre o CET (custo efetivo total) informado pelo banco.'
  );
  return h;
}

export function mostraReajuste(r) {
  if (r.atual <= 0) return erro('Informe o salário atual.');
  let h = topo(
    r.modo === 'percentual' ? 'Percentual de aumento' : 'Novo salário',
    r.modo === 'percentual' ? pct(r.percentual, 2) : brl(r.novo),
    `de ${brl(r.atual)} para ${brl(r.novo)} (${r.diferenca >= 0 ? '+' : '−'}${brl(Math.abs(r.diferenca))})`
  );
  h += recibo('Conta', [
    ['Salário atual', brl(r.atual), { tipo: 'info' }],
    [
      'Reajuste',
      pct(r.percentual, 2),
      { tipo: 'info', detalhe: r.modo === 'percentual' ? `${brl(r.novo)} ÷ ${brl(r.atual)} − 1` : '' },
    ],
    ['Diferença por mês', brl(r.diferenca), { tipo: 'info' }],
    ['Novo salário', brl(r.novo), { tipo: 'total' }],
    ['Diferença em 13 salários (12 meses + 13º)', brl(r.diferenca * 13), { tipo: 'info' }],
  ]);
  if (r.liquidoAtual !== undefined) {
    h += recibo('No bolso (líquido de INSS e IR)', [
      ['Líquido atual', brl(r.liquidoAtual), { tipo: 'info' }],
      ['Líquido novo', brl(r.liquidoNovo), { tipo: 'info' }],
      [
        'Aumento líquido por mês',
        brl(r.liquidoNovo - r.liquidoAtual),
        { tipo: 'total', detalhe: r.liquidoAtual > 0 ? pct(r.liquidoNovo / r.liquidoAtual - 1, 2) : '' },
      ],
    ]);
    h += nota(
      'O aumento líquido costuma ser menor que o bruto em percentual, porque a parte nova do salário cai nas faixas mais altas de INSS e IR.'
    );
  }
  return h;
}
