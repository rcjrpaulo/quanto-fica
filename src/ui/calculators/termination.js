// Calculators for termination and worker rights.
import { iso, parseDate, addDays, addMonths } from '../../calc/dates.js';
import { allowedNotices, termination, NOTICE_TYPES, TERMINATION_TYPES } from '../../calc/termination.js';
import { accumulatedFgts } from '../../calc/fgts.js';
import { unemploymentInsurance } from '../../calc/unemployment.js';
import { renderFgts, renderTermination, renderUnemploymentInsurance } from '../render.js';
import { dependents, variablePayAverage, options } from './fields.js';

/** Public values of the "tipo" and "aviso" parameters (see src/ui/params.js). */
const TERMINATION_PARAMS = {
  'without-cause': 'sem-justa-causa',
  resignation: 'pedido-demissao',
  'with-cause': 'justa-causa',
  agreement: 'acordo',
  'contract-end': 'fim-contrato',
  'early-by-employer': 'antecipada-empregador',
};
const NOTICE_PARAMS = {
  paid: 'indenizado',
  worked: 'trabalhado',
  'not-served': 'nao-cumprido',
  waived: 'dispensado',
  none: 'nenhum',
};

export const TERMINATION_CALCULATORS = {
  rescisao: {
    name: 'Rescisão',
    short: 'Verbas, descontos, FGTS e multa em cada tipo de desligamento.',
    category: 'termination',
    featured: true,
    sections: ['inss', 'irrf'],
    fields: [
      {
        name: 'salary',
        param: 'salario',
        label: 'Último salário bruto',
        type: 'money',
        defaultValue: '3.000,00',
        required: true,
      },
      {
        name: 'hireDate',
        param: 'admissao',
        label: 'Data de admissão',
        type: 'date',
        defaultValue: c => iso(addDays(addMonths(parseDate(c.today), -30), 1)),
        required: true,
      },
      {
        name: 'exitDate',
        param: 'saida',
        label: 'Data de saída (último dia trabalhado)',
        type: 'date',
        defaultValue: c => c.today,
        required: true,
      },
      {
        name: 'type',
        param: 'tipo',
        label: 'Motivo do desligamento',
        type: 'select',
        defaultValue: 'without-cause',
        options: options(TERMINATION_TYPES, TERMINATION_PARAMS),
      },
      {
        name: 'notice',
        param: 'aviso',
        label: 'Aviso prévio',
        type: 'select',
        defaultValue: 'paid',
        options: options(NOTICE_TYPES, NOTICE_PARAMS).map(o => ({
          ...o,
          showIf: {
            field: 'type',
            in: Object.keys(TERMINATION_TYPES).filter(typeKey => allowedNotices(typeKey).includes(o.value)),
          },
        })),
      },
      {
        name: 'remainingDays',
        param: 'diasRestantes',
        label: 'Dias que faltavam para o fim do contrato',
        type: 'integer',
        defaultValue: 30,
        min: 0,
        max: 730,
        showIf: { field: 'type', in: ['early-by-employer'] },
      },
      {
        name: 'accruedVacation',
        param: 'feriasVencidas',
        label: 'Férias vencidas (períodos completos que você não tirou)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Nenhuma' },
          { value: '1', label: '1 período, dentro do prazo' },
          { value: '1d', label: '1 período, em dobro (passou do prazo de concessão)' },
          { value: '2', label: '2 períodos (o mais antigo em dobro)' },
        ],
      },
      {
        name: 'fgtsBalance',
        param: 'saldoFgts',
        label: 'Saldo do FGTS antes da rescisão',
        type: 'money',
        defaultValue: '',
        help: 'Veja no aplicativo FGTS. Se deixar vazio, o site estima.',
      },
      { ...dependents, advanced: true },
      {
        name: 'thirteenthAdvance',
        param: 'adiantamento13',
        label: '13º já recebido neste ano (adiantamento)',
        type: 'money',
        defaultValue: '',
        advanced: true,
      },
      variablePayAverage,
    ],
    calculate: (v, t) =>
      termination(
        {
          ...v,
          accruedVacationRegular: v.accruedVacation === '1' || v.accruedVacation === '2' ? 1 : 0,
          accruedVacationDouble: v.accruedVacation === '1d' || v.accruedVacation === '2' ? 1 : 0,
        },
        t
      ),
    render: renderTermination,
  },
  fgts: {
    name: 'FGTS',
    short: 'Depósito mensal, saldo acumulado estimado e multa.',
    category: 'termination',
    sections: [],
    usesTable: true,
    fields: [
      {
        name: 'salary',
        param: 'salario',
        label: 'Salário bruto mensal',
        type: 'money',
        defaultValue: '3.000,00',
        required: true,
      },
      {
        name: 'months',
        param: 'meses',
        label: 'Tempo de trabalho a simular',
        type: 'integer',
        defaultValue: 24,
        min: 1,
        max: 600,
        suffix: 'meses',
      },
      {
        name: 'initialBalance',
        param: 'saldoInicial',
        label: 'Saldo que você já tem',
        type: 'money',
        defaultValue: '',
      },
      {
        name: 'annualRate',
        param: 'taxaAnual',
        label: 'Rendimento anual estimado',
        type: 'percent',
        defaultValue: '3',
        advanced: true,
        help: 'O FGTS rende 3% ao ano + TR, mais a distribuição de lucros. Nos últimos anos o total ficou perto da inflação.',
      },
      {
        name: 'apprentice',
        param: 'aprendiz',
        label: 'Contrato de aprendiz (alíquota de 2%)',
        type: 'checkbox',
        defaultValue: false,
        advanced: true,
      },
    ],
    calculate: (v, t) => accumulatedFgts(v, t),
    render: renderFgts,
  },
  'seguro-desemprego': {
    name: 'Seguro-desemprego',
    short: 'Valor de cada parcela e quantas você recebe.',
    category: 'termination',
    featured: true,
    sections: ['unemploymentInsurance'],
    fields: [
      {
        name: 'salary1',
        param: 'salario1',
        label: 'Último salário antes da demissão',
        type: 'money',
        defaultValue: '3.000,00',
        required: true,
      },
      { name: 'salary2', param: 'salario2', label: 'Penúltimo salário', type: 'money', defaultValue: '3.000,00' },
      { name: 'salary3', param: 'salario3', label: 'Antepenúltimo salário', type: 'money', defaultValue: '3.000,00' },
      {
        name: 'months',
        param: 'meses',
        label: 'Meses trabalhados com carteira nos últimos 36 meses',
        type: 'integer',
        defaultValue: 24,
        min: 0,
        max: 36,
      },
      {
        name: 'claimNumber',
        param: 'solicitacao',
        label: 'Qual pedido de seguro é este',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: '1ª vez' },
          { value: '2', label: '2ª vez' },
          { value: '3', label: '3ª vez ou mais' },
        ],
      },
    ],
    calculate: (v, t) =>
      unemploymentInsurance(
        { salaries: [v.salary1, v.salary2, v.salary3], months: v.months, claimNumber: v.claimNumber },
        t
      ),
    render: renderUnemploymentInsurance,
  },
};
