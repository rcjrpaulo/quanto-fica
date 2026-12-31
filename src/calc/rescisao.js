import { arred, naoNeg } from './util.js';
import { lerData, iso, somaDias, somaMeses, diffDias, diasNoMes, ultimoDiaDoMes, mesesCompletos } from './datas.js';
import { inssEmpregado } from './inss.js';
import { irrfMensal } from './irrf.js';

export const TIPOS_RESCISAO = {
  'sem-justa-causa': 'Demissão sem justa causa',
  'pedido-demissao': 'Pedido de demissão',
  'justa-causa': 'Demissão por justa causa',
  acordo: 'Acordo entre empresa e empregado (art. 484-A)',
  'fim-contrato': 'Fim do contrato de experiência ou de prazo determinado',
  'antecipada-empregador': 'Contrato a prazo encerrado antes da hora pela empresa',
};

export const TIPOS_AVISO = {
  indenizado: 'Indenizado (a empresa paga sem você trabalhar)',
  trabalhado: 'Trabalhado',
  'nao-cumprido': 'Não cumprido por você (a empresa desconta)',
  dispensado: 'Dispensado pela empresa (sem desconto)',
  nenhum: 'Não se aplica',
};

// O que cada tipo de desligamento dá direito. Os percentuais ficam na tabela do ano (t.fgts).
const REGRAS = {
  'sem-justa-causa': {
    avisos: ['indenizado', 'trabalhado'],
    decimo: true,
    feriasProp: true,
    multa: 'multaSemJustaCausa',
    saque: 'total',
    seguro: true,
  },
  'pedido-demissao': {
    avisos: ['trabalhado', 'nao-cumprido', 'dispensado'],
    decimo: true,
    feriasProp: true,
    multa: null,
    saque: 'nenhum',
    seguro: false,
  },
  'justa-causa': { avisos: ['nenhum'], decimo: false, feriasProp: false, multa: null, saque: 'nenhum', seguro: false },
  acordo: {
    avisos: ['indenizado', 'trabalhado'],
    decimo: true,
    feriasProp: true,
    multa: 'multaAcordo',
    saque: 'acordo',
    seguro: false,
  },
  'fim-contrato': { avisos: ['nenhum'], decimo: true, feriasProp: true, multa: null, saque: 'total', seguro: false },
  'antecipada-empregador': {
    avisos: ['nenhum'],
    decimo: true,
    feriasProp: true,
    multa: 'multaSemJustaCausa',
    saque: 'total',
    seguro: true,
  },
};

export function avisosPermitidos(tipo) {
  return (REGRAS[tipo] || REGRAS['sem-justa-causa']).avisos;
}

/** Aviso prévio proporcional (Lei 12.506/2011): dias-base + acréscimo por ano completo, até o máximo. */
export function avisoPrevioDias(anosCompletosDeCasa, t) {
  const a = t.avisoPrevio;
  return Math.min(a.maximoDias, a.diasBase + a.diasPorAno * Math.max(0, Math.floor(anosCompletosDeCasa)));
}

/** Anos completos de casa contando o último dia trabalhado como dia cheio. */
export function anosDeCasa(admissao, saida) {
  return Math.floor(mesesCompletos(admissao, somaDias(saida, 1)) / 12);
}

/**
 * Avos de 13º: meses do período [inicio, fim] em que houve pelo menos N dias de trabalho
 * (N = t.trabalho.diasFracaoMes, hoje 15).
 */
export function avosDecimo(inicio, fim, t) {
  if (fim < inicio) return 0;
  let avos = 0;
  let ano = inicio.getUTCFullYear();
  let mes = inicio.getUTCMonth();
  for (let guarda = 0; guarda < 36; guarda++) {
    const primeiro = new Date(Date.UTC(ano, mes, 1));
    if (primeiro > fim) break;
    const ultimo = new Date(Date.UTC(ano, mes, diasNoMes(ano, mes)));
    const de = inicio > primeiro ? inicio : primeiro;
    const ate = fim < ultimo ? fim : ultimo;
    if (diffDias(de, ate) + 1 >= t.trabalho.diasFracaoMes) avos++;
    mes++;
    if (mes > 11) {
      mes = 0;
      ano++;
    }
  }
  return avos;
}

/**
 * Avos de férias proporcionais: meses completos desde o último "aniversário" da admissão,
 * mais um se a sobra for de pelo menos N dias (fração superior a 14 dias).
 */
export function avosFerias(admissao, fim, t) {
  if (fim < admissao) return { avos: 0, inicioPeriodo: admissao, periodosCompletos: 0 };
  const fimExclusivo = somaDias(fim, 1);
  const meses = mesesCompletos(admissao, fimExclusivo);
  const periodosCompletos = Math.floor(meses / 12);
  const inicioPeriodo = somaMeses(admissao, periodosCompletos * 12);
  const mesesNoPeriodo = meses - periodosCompletos * 12;
  const sobra = diffDias(somaMeses(admissao, meses), fimExclusivo);
  const avos = Math.min(12, mesesNoPeriodo + (sobra >= t.trabalho.diasFracaoMes ? 1 : 0));
  return { avos, inicioPeriodo, periodosCompletos };
}

/** Dias de saldo de salário no mês da saída (mês comercial de 30 dias). */
export function diasSaldo(admissao, saida) {
  const dia = ultimoDiaDoMes(saida) ? 30 : Math.min(30, saida.getUTCDate());
  const mesmoMes =
    admissao.getUTCFullYear() === saida.getUTCFullYear() && admissao.getUTCMonth() === saida.getUTCMonth();
  const inicio = mesmoMes ? Math.min(30, admissao.getUTCDate()) : 1;
  return Math.max(0, dia - inicio + 1);
}

/**
 * Cálculo da rescisão.
 * Entrada: salario, admissao e saida ("AAAA-MM-DD", saída = último dia trabalhado), tipo, aviso,
 * feriasVencidasSimples e feriasVencidasDobro (quantidade de períodos), saldoFgts (opcional),
 * dependentes, adiantamento13 (já recebido no ano), diasRestantes (contrato a prazo rompido pela empresa),
 * mediaVariaveis (média de horas extras/comissões que integra as verbas).
 */
export function rescisao(e, t) {
  const salarioBase = naoNeg(e.salario);
  const media = naoNeg(e.mediaVariaveis);
  const salario = salarioBase + media;
  const adm = lerData(e.admissao);
  const saida = lerData(e.saida);
  if (!adm || !saida) return { erro: 'Informe as datas de admissão e de saída.' };
  if (saida < adm) return { erro: 'A data de saída não pode ser anterior à admissão.' };
  if (salario <= 0) return { erro: 'Informe o salário bruto mensal.' };

  const tipo = REGRAS[e.tipo] ? e.tipo : 'sem-justa-causa';
  const regra = REGRAS[tipo];
  const aviso = regra.avisos.includes(e.aviso) ? e.aviso : regra.avisos[0];
  const tr = t.trabalho;
  const dia = salario / 30;

  const anos = anosDeCasa(adm, saida);
  const mesesTrabalhados = mesesCompletos(adm, somaDias(saida, 1));

  // aviso prévio
  let diasAviso = 0;
  if (tipo === 'sem-justa-causa' || tipo === 'acordo') diasAviso = avisoPrevioDias(anos, t);
  else if (tipo === 'pedido-demissao') diasAviso = t.avisoPrevio.diasBase;
  let diasIndenizados = 0;
  if (aviso === 'indenizado') diasIndenizados = tipo === 'acordo' ? diasAviso * t.avisoPrevio.fatorAcordo : diasAviso;
  const diasProjecao = Math.floor(diasIndenizados);
  const fimProjetado = somaDias(saida, diasProjecao);

  const verbas = [];
  const descontos = [];
  const alertas = [];
  const add = (lista, chave, rotulo, valor, detalhe, incide = {}) => {
    const v = arred(valor);
    if (v > 0)
      lista.push({ chave, rotulo, valor: v, detalhe, inss: !!incide.inss, irrf: !!incide.irrf, fgts: !!incide.fgts });
    return v;
  };

  // saldo de salário
  const dSaldo = diasSaldo(adm, saida);
  const saldo = add(
    verbas,
    'saldo',
    'Saldo de salário',
    dia * dSaldo,
    `${dSaldo} ${dSaldo === 1 ? 'dia trabalhado' : 'dias trabalhados'} no mês da saída`,
    { inss: true, irrf: true, fgts: true }
  );

  // aviso prévio indenizado
  const avisoIndenizado = add(
    verbas,
    'aviso',
    tipo === 'acordo' ? 'Aviso prévio indenizado (metade)' : 'Aviso prévio indenizado',
    dia * diasIndenizados,
    tipo === 'acordo'
      ? `metade de ${diasAviso} dias = ${String(diasIndenizados).replace('.', ',')} dias`
      : `${diasAviso} dias`,
    { fgts: true }
  );

  // 13º proporcional
  let avos13 = 0;
  let avos13Projecao = 0;
  if (regra.decimo) {
    const jan = new Date(Date.UTC(saida.getUTCFullYear(), 0, 1));
    const inicio13 = adm > jan ? adm : jan;
    avos13 = avosDecimo(inicio13, saida, t);
    avos13Projecao = avosDecimo(inicio13, fimProjetado, t) - avos13;
  }
  const decimo = add(verbas, 'decimo', '13º salário proporcional', (salario * avos13) / 12, `${avos13}/12`, {
    inss: true,
    irrf: true,
    fgts: true,
  });
  const decimoAviso = add(
    verbas,
    'decimoAviso',
    '13º sobre o aviso indenizado',
    (salario * avos13Projecao) / 12,
    `${avos13Projecao}/12`,
    { inss: true, irrf: true, fgts: true }
  );

  // férias
  const simples = Math.max(0, Math.floor(naoNeg(e.feriasVencidasSimples)));
  const dobro = Math.max(0, Math.floor(naoNeg(e.feriasVencidasDobro)));
  const fatorTerco = 1 + 1 / tr.divisorTercoFerias;
  add(
    verbas,
    'feriasVencidas',
    'Férias vencidas + 1/3',
    salario * simples * fatorTerco,
    `${simples} ${simples === 1 ? 'período' : 'períodos'} de 30 dias`
  );
  add(
    verbas,
    'feriasDobro',
    'Férias vencidas em dobro + 1/3',
    salario * dobro * 2 * fatorTerco,
    `${dobro} ${dobro === 1 ? 'período' : 'períodos'} fora do prazo de concessão`
  );
  const fp = avosFerias(adm, saida, t);
  let avosFer = 0;
  let avosFerProjecao = 0;
  if (regra.feriasProp) {
    avosFer = fp.avos;
    if (diasProjecao > 0) {
      const comProjecao = avosFerias(adm, fimProjetado, t);
      const totalSaida = fp.periodosCompletos * 12 + fp.avos;
      const totalProjecao = comProjecao.periodosCompletos * 12 + comProjecao.avos;
      avosFerProjecao = Math.max(0, totalProjecao - totalSaida);
    }
  }
  add(verbas, 'feriasProp', 'Férias proporcionais + 1/3', ((salario * avosFer) / 12) * fatorTerco, `${avosFer}/12`);
  add(
    verbas,
    'feriasAviso',
    'Férias sobre o aviso indenizado + 1/3',
    ((salario * avosFerProjecao) / 12) * fatorTerco,
    `${avosFerProjecao}/12`
  );

  // contrato a prazo rompido antes pela empresa (art. 479 da CLT): metade do que faltava receber
  let indenizacao479 = 0;
  if (tipo === 'antecipada-empregador') {
    const restantes = Math.floor(naoNeg(e.diasRestantes));
    indenizacao479 = add(
      verbas,
      'art479',
      'Indenização do art. 479 (metade dos dias que faltavam)',
      (dia * restantes) / 2,
      `${restantes} dias restantes`
    );
  }

  // descontos
  const inssSaldo = inssEmpregado(saldo, t);
  add(descontos, 'inssSaldo', 'INSS sobre o saldo de salário', inssSaldo.valor, 'tabela progressiva');
  const total13 = arred(decimo + decimoAviso);
  const inss13 = inssEmpregado(total13, t);
  add(descontos, 'inss13', 'INSS sobre o 13º', inss13.valor, 'calculado em separado');
  const irSaldo = irrfMensal({ rendimento: saldo, inss: inssSaldo.valor, dependentes: e.dependentes }, t);
  add(descontos, 'irSaldo', 'IRRF sobre o saldo de salário', irSaldo.valor, 'tabela mensal');
  const regrasIr = t.irrf.regras || {};
  const ir13 = irrfMensal(
    {
      rendimento: total13,
      inss: inss13.valor,
      dependentes: e.dependentes,
      permitirSimplificado: regrasIr.simplificadoNo13 !== false,
      aplicarReducao: regrasIr.reducaoNo13 !== false,
    },
    t
  );
  add(descontos, 'ir13', 'IRRF sobre o 13º', ir13.valor, 'tributação exclusiva');
  if (aviso === 'nao-cumprido')
    add(descontos, 'avisoDesconto', 'Aviso prévio não cumprido', salario, `${t.avisoPrevio.diasBase} dias de salário`);
  add(descontos, 'adiantamento13', 'Adiantamento de 13º já recebido', naoNeg(e.adiantamento13), 'informado por você');

  const totalVerbas = arred(verbas.reduce((s, v) => s + v.valor, 0));
  const totalDescontos = arred(descontos.reduce((s, v) => s + v.valor, 0));
  const liquido = arred(totalVerbas - totalDescontos);

  // FGTS
  const baseFgtsRescisao = arred(saldo + avisoIndenizado + total13);
  const depositoRescisao = arred(baseFgtsRescisao * t.fgts.aliquota);
  const informado =
    e.saldoFgts !== undefined && e.saldoFgts !== null && e.saldoFgts !== '' && Number.isFinite(Number(e.saldoFgts));
  const saldoAnterior = informado
    ? arred(naoNeg(e.saldoFgts))
    : arred(salario * t.fgts.aliquota * Math.max(0, mesesTrabalhados - dSaldo / 30) * (13 / 12));
  const baseMulta = arred(saldoAnterior + depositoRescisao);
  const percentualMulta = regra.multa ? t.fgts[regra.multa] : 0;
  const multa = arred(baseMulta * percentualMulta);
  const percentualSaque = regra.saque === 'total' ? 1 : regra.saque === 'acordo' ? t.fgts.saqueAcordo : 0;
  const saqueSaldo = arred(baseMulta * percentualSaque);
  const fgts = {
    saldoAnterior,
    estimado: !informado,
    baseRescisao: baseFgtsRescisao,
    depositoRescisao,
    baseMulta,
    percentualMulta,
    multa,
    percentualSaque,
    saqueSaldo,
    totalSaque: arred(saqueSaldo + multa),
  };

  if (fp.periodosCompletos > 0 && simples + dobro === 0) {
    alertas.push(
      `Você completou ${fp.periodosCompletos} ${fp.periodosCompletos === 1 ? 'período' : 'períodos'} de férias no contrato. Se algum deles não foi tirado, informe em "Férias vencidas" para entrar na conta.`
    );
  }
  if (aviso === 'trabalhado')
    alertas.push(
      'No aviso trabalhado, a data de saída deve ser o último dia do aviso: os dias trabalhados nele já entram no saldo de salário.'
    );
  if (tipo === 'acordo') alertas.push('No acordo você saca até 80% do FGTS e não tem direito ao seguro-desemprego.');

  return {
    ano: t.ano,
    tipo,
    aviso,
    salario: arred(salario),
    datas: { admissao: iso(adm), saida: iso(saida), projetada: iso(fimProjetado) },
    tempo: { anos, meses: mesesTrabalhados },
    avisoPrevio: { dias: diasAviso, diasIndenizados, diasProjecao },
    avos: {
      decimo: avos13,
      decimoAviso: avos13Projecao,
      ferias: avosFer,
      feriasAviso: avosFerProjecao,
      periodosCompletos: fp.periodosCompletos,
    },
    diasSaldo: dSaldo,
    verbas,
    descontos,
    inssSaldo,
    inss13,
    irSaldo,
    ir13,
    indenizacao479,
    totalVerbas,
    totalDescontos,
    liquido,
    fgts,
    seguroDesemprego: regra.seguro,
    totalGeral: arred(liquido + fgts.totalSaque),
    alertas,
  };
}
