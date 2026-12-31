// Calculadoras de demissão e direitos.
import { iso, lerData, somaDias, somaMeses } from '../../calc/datas.js';
import { avisosPermitidos, rescisao, TIPOS_AVISO, TIPOS_RESCISAO } from '../../calc/rescisao.js';
import { fgtsAcumulado } from '../../calc/fgts.js';
import { seguroDesemprego } from '../../calc/seguro.js';
import { mostraFgts, mostraRescisao, mostraSeguro } from '../render.js';
import { dependentes, mediaVariaveis, opcoes } from './campos.js';

export const DE_DEMISSAO = {
  rescisao: {
    nome: 'Rescisão',
    curto: 'Verbas, descontos, FGTS e multa em cada tipo de desligamento.',
    categoria: 'demissao',
    destaque: true,
    secoes: ['inss', 'irrf'],
    campos: [
      { nome: 'salario', rotulo: 'Último salário bruto', tipo: 'dinheiro', padrao: '3.000,00', obrigatorio: true },
      {
        nome: 'admissao',
        rotulo: 'Data de admissão',
        tipo: 'data',
        padrao: c => iso(somaDias(somaMeses(lerData(c.hoje), -30), 1)),
        obrigatorio: true,
      },
      {
        nome: 'saida',
        rotulo: 'Data de saída (último dia trabalhado)',
        tipo: 'data',
        padrao: c => c.hoje,
        obrigatorio: true,
      },
      {
        nome: 'tipo',
        rotulo: 'Motivo do desligamento',
        tipo: 'select',
        padrao: 'sem-justa-causa',
        opcoes: opcoes(TIPOS_RESCISAO),
      },
      {
        nome: 'aviso',
        rotulo: 'Aviso prévio',
        tipo: 'select',
        padrao: 'indenizado',
        opcoes: Object.entries(TIPOS_AVISO).map(([valor, rotulo]) => ({
          valor,
          rotulo,
          se: { campo: 'tipo', em: Object.keys(TIPOS_RESCISAO).filter(tp => avisosPermitidos(tp).includes(valor)) },
        })),
      },
      {
        nome: 'diasRestantes',
        rotulo: 'Dias que faltavam para o fim do contrato',
        tipo: 'inteiro',
        padrao: 30,
        min: 0,
        max: 730,
        mostrarSe: { campo: 'tipo', em: ['antecipada-empregador'] },
      },
      {
        nome: 'feriasVencidas',
        rotulo: 'Férias vencidas (períodos completos que você não tirou)',
        tipo: 'select',
        padrao: '0',
        opcoes: [
          { valor: '0', rotulo: 'Nenhuma' },
          { valor: '1', rotulo: '1 período, dentro do prazo' },
          { valor: '1d', rotulo: '1 período, em dobro (passou do prazo de concessão)' },
          { valor: '2', rotulo: '2 períodos (o mais antigo em dobro)' },
        ],
      },
      {
        nome: 'saldoFgts',
        rotulo: 'Saldo do FGTS antes da rescisão',
        tipo: 'dinheiro',
        padrao: '',
        ajuda: 'Veja no aplicativo FGTS. Se deixar vazio, o site estima.',
      },
      { ...dependentes, avancado: true },
      {
        nome: 'adiantamento13',
        rotulo: '13º já recebido neste ano (adiantamento)',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
      },
      mediaVariaveis,
    ],
    calcular: (v, t) =>
      rescisao(
        {
          ...v,
          feriasVencidasSimples: v.feriasVencidas === '1' || v.feriasVencidas === '2' ? 1 : 0,
          feriasVencidasDobro: v.feriasVencidas === '1d' || v.feriasVencidas === '2' ? 1 : 0,
        },
        t
      ),
    mostrar: mostraRescisao,
  },
  fgts: {
    nome: 'FGTS',
    curto: 'Depósito mensal, saldo acumulado estimado e multa.',
    categoria: 'demissao',
    secoes: [],
    usaTabela: true,
    campos: [
      { nome: 'salario', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '3.000,00', obrigatorio: true },
      {
        nome: 'meses',
        rotulo: 'Tempo de trabalho a simular',
        tipo: 'inteiro',
        padrao: 24,
        min: 1,
        max: 600,
        sufixo: 'meses',
      },
      { nome: 'saldoInicial', rotulo: 'Saldo que você já tem', tipo: 'dinheiro', padrao: '' },
      {
        nome: 'taxaAnual',
        rotulo: 'Rendimento anual estimado',
        tipo: 'percentual',
        padrao: '3',
        avancado: true,
        ajuda:
          'O FGTS rende 3% ao ano + TR, mais a distribuição de lucros. Nos últimos anos o total ficou perto da inflação.',
      },
      {
        nome: 'aprendiz',
        rotulo: 'Contrato de aprendiz (alíquota de 2%)',
        tipo: 'checkbox',
        padrao: false,
        avancado: true,
      },
    ],
    calcular: (v, t) => fgtsAcumulado(v, t),
    mostrar: mostraFgts,
  },
  'seguro-desemprego': {
    nome: 'Seguro-desemprego',
    curto: 'Valor de cada parcela e quantas você recebe.',
    categoria: 'demissao',
    destaque: true,
    secoes: ['seguroDesemprego'],
    campos: [
      {
        nome: 'salario1',
        rotulo: 'Último salário antes da demissão',
        tipo: 'dinheiro',
        padrao: '3.000,00',
        obrigatorio: true,
      },
      { nome: 'salario2', rotulo: 'Penúltimo salário', tipo: 'dinheiro', padrao: '3.000,00' },
      { nome: 'salario3', rotulo: 'Antepenúltimo salário', tipo: 'dinheiro', padrao: '3.000,00' },
      {
        nome: 'meses',
        rotulo: 'Meses trabalhados com carteira nos últimos 36 meses',
        tipo: 'inteiro',
        padrao: 24,
        min: 0,
        max: 36,
      },
      {
        nome: 'solicitacao',
        rotulo: 'Qual pedido de seguro é este',
        tipo: 'select',
        padrao: '1',
        opcoes: [
          { valor: '1', rotulo: '1ª vez' },
          { valor: '2', rotulo: '2ª vez' },
          { valor: '3', rotulo: '3ª vez ou mais' },
        ],
      },
    ],
    calcular: (v, t) =>
      seguroDesemprego(
        { salarios: [v.salario1, v.salario2, v.salario3], meses: v.meses, solicitacao: v.solicitacao },
        t
      ),
    mostrar: mostraSeguro,
  },
};
