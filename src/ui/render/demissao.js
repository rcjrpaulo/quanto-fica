// Telas de resultado da saída do emprego: rescisão, FGTS e seguro-desemprego.
import { brl, num, pct, plural } from '../../calc/util.js';
import { formataData } from '../../calc/datas.js';
import { TIPOS_AVISO, TIPOS_RESCISAO } from '../../calc/rescisao.js';
import { blocoInss, blocoIrrf } from './impostos.js';
import { avisoProvisorio, erro, esc, nota, passo, recibo, tabela, topo } from './pecas.js';

function notaAvisoPrevio(r, t) {
  if (r.avisoPrevio.dias <= 0) return '';
  let txt = `Aviso prévio de <strong>${r.avisoPrevio.dias} dias</strong>`;
  if (r.tipo !== 'pedido-demissao')
    txt += ` (${t.avisoPrevio.diasBase} + ${t.avisoPrevio.diasPorAno} por ano completo: ${r.tempo.anos} ${plural(r.tempo.anos, 'ano', 'anos')})`;
  txt += ` — ${esc(TIPOS_AVISO[r.aviso].toLowerCase())}.`;
  if (r.avisoPrevio.diasProjecao > 0)
    txt += ` O contrato é projetado até <strong>${formataData(r.datas.projetada)}</strong>, e esse tempo conta para 13º e férias.`;
  return nota(txt);
}

function passoFgts(f, t) {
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
  return passo('FGTS e multa', f.percentualSaque > 0 ? brl(f.totalSaque) : '', corpoFgts);
}

/** INSS e IR do saldo de salário e do 13º, cada um com a sua conta (fechados por padrão). */
function passosImpostosRescisao(r, t) {
  let h = passo('INSS sobre o saldo de salário', brl(r.inssSaldo.valor), blocoInss(r.inssSaldo, t, 'saldo'), false);
  if (r.inss13.base > 0) h += passo('INSS sobre o 13º', brl(r.inss13.valor), blocoInss(r.inss13, t, '13º'), false);
  h += passo(
    'Imposto de Renda sobre o saldo de salário',
    brl(r.irSaldo.valor),
    blocoIrrf(r.irSaldo, t, { oQue: 'saldo de salário' }),
    false
  );
  if (r.ir13.rendimento > 0)
    h += passo('Imposto de Renda sobre o 13º', brl(r.ir13.valor), blocoIrrf(r.ir13, t, { oQue: '13º' }), false);
  return h;
}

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
  h += notaAvisoPrevio(r, t);
  h += passoFgts(r.fgts, t);

  if (r.totalGeral !== r.liquido)
    h += recibo('', [['Rescisão líquida + FGTS que você pode sacar', brl(r.totalGeral), { tipo: 'total' }]]);
  h += passosImpostosRescisao(r, t);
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
