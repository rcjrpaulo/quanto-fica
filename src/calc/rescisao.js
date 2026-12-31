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

/** Quantos dias de aviso existem, quantos são pagos em dinheiro e quantos projetam o fim do contrato. */
function contaAviso(tipo, aviso, anos, t) {
  let dias = 0;
  if (tipo === 'sem-justa-causa' || tipo === 'acordo') dias = avisoPrevioDias(anos, t);
  else if (tipo === 'pedido-demissao') dias = t.avisoPrevio.diasBase;
  let diasIndenizados = 0;
  if (aviso === 'indenizado') diasIndenizados = tipo === 'acordo' ? dias * t.avisoPrevio.fatorAcordo : dias;
  return { dias, diasIndenizados, diasProjecao: Math.floor(diasIndenizados) };
}

/** Avos de 13º até a saída e os que o aviso indenizado acrescenta. */
function avos13DaRescisao(c) {
  if (!c.regra.decimo) return { avos: 0, projecao: 0 };
  const jan = new Date(Date.UTC(c.saida.getUTCFullYear(), 0, 1));
  const inicio = c.adm > jan ? c.adm : jan;
  const avos = avosDecimo(inicio, c.saida, c.t);
  return { avos, projecao: avosDecimo(inicio, c.fimProjetado, c.t) - avos };
}

/** Avos de férias proporcionais até a saída e os que o aviso indenizado acrescenta. */
function avosFeriasDaRescisao(c) {
  const naSaida = avosFerias(c.adm, c.saida, c.t);
  const { periodosCompletos } = naSaida;
  if (!c.regra.feriasProp) return { avos: 0, projecao: 0, periodosCompletos };
  let projecao = 0;
  if (c.avisoPrevio.diasProjecao > 0) {
    const comProjecao = avosFerias(c.adm, c.fimProjetado, c.t);
    const totalSaida = periodosCompletos * 12 + naSaida.avos;
    const totalProjecao = comProjecao.periodosCompletos * 12 + comProjecao.avos;
    projecao = Math.max(0, totalProjecao - totalSaida);
  }
  return { avos: naSaida.avos, projecao, periodosCompletos };
}

/** Lista de verbas ou descontos: `soma` guarda só o que for maior que zero e devolve o valor arredondado. */
function novaLista() {
  const itens = [];
  const soma = (chave, rotulo, valor, detalhe, incide = {}) => {
    const v = arred(valor);
    if (v > 0)
      itens.push({ chave, rotulo, valor: v, detalhe, inss: !!incide.inss, irrf: !!incide.irrf, fgts: !!incide.fgts });
    return v;
  };
  return { itens, soma, total: () => arred(itens.reduce((s, v) => s + v.valor, 0)) };
}

/** Tudo o que a empresa paga. */
function verbasDaRescisao(e, c) {
  const { salario, dia, tipo, avos13, avosFer, avisoPrevio } = c;
  const { itens, soma, total } = novaLista();
  const tudoIncide = { inss: true, irrf: true, fgts: true };
  const saldo = soma(
    'saldo',
    'Saldo de salário',
    dia * c.dSaldo,
    `${c.dSaldo} ${c.dSaldo === 1 ? 'dia trabalhado' : 'dias trabalhados'} no mês da saída`,
    tudoIncide
  );
  const avisoIndenizado = soma(
    'aviso',
    tipo === 'acordo' ? 'Aviso prévio indenizado (metade)' : 'Aviso prévio indenizado',
    dia * avisoPrevio.diasIndenizados,
    tipo === 'acordo'
      ? `metade de ${avisoPrevio.dias} dias = ${String(avisoPrevio.diasIndenizados).replace('.', ',')} dias`
      : `${avisoPrevio.dias} dias`,
    { fgts: true }
  );
  const decimo = soma(
    'decimo',
    '13º salário proporcional',
    (salario * avos13.avos) / 12,
    `${avos13.avos}/12`,
    tudoIncide
  );
  const decimoAviso = soma(
    'decimoAviso',
    '13º sobre o aviso indenizado',
    (salario * avos13.projecao) / 12,
    `${avos13.projecao}/12`,
    tudoIncide
  );

  const { simples, dobro } = c.feriasVencidas;
  const fatorTerco = 1 + 1 / c.t.trabalho.divisorTercoFerias;
  soma(
    'feriasVencidas',
    'Férias vencidas + 1/3',
    salario * simples * fatorTerco,
    `${simples} ${simples === 1 ? 'período' : 'períodos'} de 30 dias`
  );
  soma(
    'feriasDobro',
    'Férias vencidas em dobro + 1/3',
    salario * dobro * 2 * fatorTerco,
    `${dobro} ${dobro === 1 ? 'período' : 'períodos'} fora do prazo de concessão`
  );
  soma('feriasProp', 'Férias proporcionais + 1/3', ((salario * avosFer.avos) / 12) * fatorTerco, `${avosFer.avos}/12`);
  soma(
    'feriasAviso',
    'Férias sobre o aviso indenizado + 1/3',
    ((salario * avosFer.projecao) / 12) * fatorTerco,
    `${avosFer.projecao}/12`
  );

  // contrato a prazo rompido antes pela empresa (art. 479 da CLT): metade do que faltava receber
  let indenizacao479 = 0;
  if (tipo === 'antecipada-empregador') {
    const restantes = Math.floor(naoNeg(e.diasRestantes));
    indenizacao479 = soma(
      'art479',
      'Indenização do art. 479 (metade dos dias que faltavam)',
      (dia * restantes) / 2,
      `${restantes} dias restantes`
    );
  }
  return { itens, total: total(), saldo, avisoIndenizado, total13: arred(decimo + decimoAviso), indenizacao479 };
}

/** INSS e IR (saldo de salário e 13º, calculados em separado), aviso não cumprido e adiantamento de 13º. */
function descontosDaRescisao(e, c, verbas) {
  const { t } = c;
  const { itens, soma, total } = novaLista();
  const inssSaldo = inssEmpregado(verbas.saldo, t);
  soma('inssSaldo', 'INSS sobre o saldo de salário', inssSaldo.valor, 'tabela progressiva');
  const inss13 = inssEmpregado(verbas.total13, t);
  soma('inss13', 'INSS sobre o 13º', inss13.valor, 'calculado em separado');
  const irSaldo = irrfMensal({ rendimento: verbas.saldo, inss: inssSaldo.valor, dependentes: e.dependentes }, t);
  soma('irSaldo', 'IRRF sobre o saldo de salário', irSaldo.valor, 'tabela mensal');
  const regrasIr = t.irrf.regras || {};
  const ir13 = irrfMensal(
    {
      rendimento: verbas.total13,
      inss: inss13.valor,
      dependentes: e.dependentes,
      permitirSimplificado: regrasIr.simplificadoNo13 !== false,
      aplicarReducao: regrasIr.reducaoNo13 !== false,
    },
    t
  );
  soma('ir13', 'IRRF sobre o 13º', ir13.valor, 'tributação exclusiva');
  if (c.aviso === 'nao-cumprido')
    soma('avisoDesconto', 'Aviso prévio não cumprido', c.salario, `${t.avisoPrevio.diasBase} dias de salário`);
  soma('adiantamento13', 'Adiantamento de 13º já recebido', naoNeg(e.adiantamento13), 'informado por você');
  return { itens, total: total(), inssSaldo, inss13, irSaldo, ir13 };
}

/** Saldo (informado ou estimado), depósito da rescisão, multa e quanto pode ser sacado. */
function fgtsDaRescisao(e, c, verbas) {
  const { t, regra } = c;
  const baseRescisao = arred(verbas.saldo + verbas.avisoIndenizado + verbas.total13);
  const depositoRescisao = arred(baseRescisao * t.fgts.aliquota);
  const informado =
    e.saldoFgts !== undefined && e.saldoFgts !== null && e.saldoFgts !== '' && Number.isFinite(Number(e.saldoFgts));
  const saldoAnterior = informado
    ? arred(naoNeg(e.saldoFgts))
    : arred(c.salario * t.fgts.aliquota * Math.max(0, c.mesesTrabalhados - c.dSaldo / 30) * (13 / 12));
  const baseMulta = arred(saldoAnterior + depositoRescisao);
  const percentualMulta = regra.multa ? t.fgts[regra.multa] : 0;
  const multa = arred(baseMulta * percentualMulta);
  const percentualSaque = regra.saque === 'total' ? 1 : regra.saque === 'acordo' ? t.fgts.saqueAcordo : 0;
  const saqueSaldo = arred(baseMulta * percentualSaque);
  return {
    saldoAnterior,
    estimado: !informado,
    baseRescisao,
    depositoRescisao,
    baseMulta,
    percentualMulta,
    multa,
    percentualSaque,
    saqueSaldo,
    totalSaque: arred(saqueSaldo + multa),
  };
}

function alertasDaRescisao(c) {
  const alertas = [];
  const { periodosCompletos } = c.avosFer;
  if (periodosCompletos > 0 && c.feriasVencidas.simples + c.feriasVencidas.dobro === 0) {
    alertas.push(
      `Você completou ${periodosCompletos} ${periodosCompletos === 1 ? 'período' : 'períodos'} de férias no contrato. Se algum deles não foi tirado, informe em "Férias vencidas" para entrar na conta.`
    );
  }
  if (c.aviso === 'trabalhado')
    alertas.push(
      'No aviso trabalhado, a data de saída deve ser o último dia do aviso: os dias trabalhados nele já entram no saldo de salário.'
    );
  if (c.tipo === 'acordo') alertas.push('No acordo você saca até 80% do FGTS e não tem direito ao seguro-desemprego.');
  return alertas;
}

/** Confere a entrada e reúne o que todas as partes da conta usam (datas, regra do desligamento, avos). */
function contextoDaRescisao(e, t) {
  const salario = naoNeg(e.salario) + naoNeg(e.mediaVariaveis);
  const adm = lerData(e.admissao);
  const saida = lerData(e.saida);
  if (!adm || !saida) return { erro: 'Informe as datas de admissão e de saída.' };
  if (saida < adm) return { erro: 'A data de saída não pode ser anterior à admissão.' };
  if (salario <= 0) return { erro: 'Informe o salário bruto mensal.' };

  const tipo = REGRAS[e.tipo] ? e.tipo : 'sem-justa-causa';
  const regra = REGRAS[tipo];
  const aviso = regra.avisos.includes(e.aviso) ? e.aviso : regra.avisos[0];
  const anos = anosDeCasa(adm, saida);
  const avisoPrevio = contaAviso(tipo, aviso, anos, t);
  const c = {
    t,
    salario,
    dia: salario / 30,
    adm,
    saida,
    fimProjetado: somaDias(saida, avisoPrevio.diasProjecao),
    tipo,
    regra,
    aviso,
    avisoPrevio,
    anos,
    mesesTrabalhados: mesesCompletos(adm, somaDias(saida, 1)),
    dSaldo: diasSaldo(adm, saida),
    feriasVencidas: {
      simples: Math.max(0, Math.floor(naoNeg(e.feriasVencidasSimples))),
      dobro: Math.max(0, Math.floor(naoNeg(e.feriasVencidasDobro))),
    },
  };
  return { ...c, avos13: avos13DaRescisao(c), avosFer: avosFeriasDaRescisao(c) };
}

/**
 * Cálculo da rescisão.
 * Entrada: salario, admissao e saida ("AAAA-MM-DD", saída = último dia trabalhado), tipo, aviso,
 * feriasVencidasSimples e feriasVencidasDobro (quantidade de períodos), saldoFgts (opcional),
 * dependentes, adiantamento13 (já recebido no ano), diasRestantes (contrato a prazo rompido pela empresa),
 * mediaVariaveis (média de horas extras/comissões que integra as verbas).
 */
export function rescisao(e, t) {
  const c = contextoDaRescisao(e, t);
  if (c.erro) return { erro: c.erro };
  const verbas = verbasDaRescisao(e, c);
  const descontos = descontosDaRescisao(e, c, verbas);
  const liquido = arred(verbas.total - descontos.total);
  const fgts = fgtsDaRescisao(e, c, verbas);
  return {
    ano: t.ano,
    tipo: c.tipo,
    aviso: c.aviso,
    salario: arred(c.salario),
    datas: { admissao: iso(c.adm), saida: iso(c.saida), projetada: iso(c.fimProjetado) },
    tempo: { anos: c.anos, meses: c.mesesTrabalhados },
    avisoPrevio: c.avisoPrevio,
    avos: {
      decimo: c.avos13.avos,
      decimoAviso: c.avos13.projecao,
      ferias: c.avosFer.avos,
      feriasAviso: c.avosFer.projecao,
      periodosCompletos: c.avosFer.periodosCompletos,
    },
    diasSaldo: c.dSaldo,
    verbas: verbas.itens,
    descontos: descontos.itens,
    inssSaldo: descontos.inssSaldo,
    inss13: descontos.inss13,
    irSaldo: descontos.irSaldo,
    ir13: descontos.ir13,
    indenizacao479: verbas.indenizacao479,
    totalVerbas: verbas.total,
    totalDescontos: descontos.total,
    liquido,
    fgts,
    seguroDesemprego: c.regra.seguro,
    totalGeral: arred(liquido + fgts.totalSaque),
    alertas: alertasDaRescisao(c),
  };
}
