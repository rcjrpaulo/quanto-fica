// Calculators for money and interest.
import { compareLoans, compoundInterest } from '../../calc/finance.js';
import { renderLoan, renderInterest } from '../render.js';

export const FINANCE_CALCULATORS = {
  'juros-compostos': {
    name: 'Juros compostos',
    short: 'Quanto rende um valor com aportes mensais.',
    category: 'finance',
    fields: [
      { name: 'initial', param: 'inicial', label: 'Valor inicial', type: 'money', defaultValue: '1.000,00' },
      { name: 'contribution', param: 'aporte', label: 'Aporte por mês', type: 'money', defaultValue: '300,00' },
      {
        name: 'interestRate',
        param: 'taxa',
        label: 'Taxa de juros',
        type: 'percent',
        defaultValue: '10',
        required: true,
      },
      {
        name: 'ratePeriod',
        param: 'periodoTaxa',
        label: 'A taxa é',
        type: 'select',
        defaultValue: 'year',
        options: [
          { value: 'year', param: 'ano', label: 'ao ano' },
          { value: 'month', param: 'mes', label: 'ao mês' },
        ],
      },
      { name: 'term', param: 'prazo', label: 'Prazo', type: 'integer', defaultValue: 10, min: 1, max: 1200 },
      {
        name: 'termUnit',
        param: 'unidadePrazo',
        label: 'O prazo está em',
        type: 'select',
        defaultValue: 'years',
        options: [
          { value: 'years', param: 'anos', label: 'anos' },
          { value: 'months', param: 'meses', label: 'meses' },
        ],
      },
    ],
    calculate: v => compoundInterest({ ...v, months: v.termUnit === 'years' ? (v.term || 0) * 12 : v.term }),
    render: renderInterest,
  },
  'financiamento-price-sac': {
    name: 'Financiamento: Price x SAC',
    short: 'Parcelas, juros totais e a tabela mês a mês nos dois sistemas.',
    category: 'finance',
    fields: [
      {
        name: 'value',
        param: 'valor',
        label: 'Valor financiado',
        type: 'money',
        defaultValue: '200.000,00',
        required: true,
      },
      {
        name: 'interestRate',
        param: 'taxa',
        label: 'Taxa de juros',
        type: 'percent',
        defaultValue: '11',
        required: true,
      },
      {
        name: 'ratePeriod',
        param: 'periodoTaxa',
        label: 'A taxa é',
        type: 'select',
        defaultValue: 'year',
        options: [
          { value: 'year', param: 'ano', label: 'ao ano' },
          { value: 'month', param: 'mes', label: 'ao mês' },
        ],
      },
      {
        name: 'months',
        param: 'meses',
        label: 'Prazo',
        type: 'integer',
        defaultValue: 240,
        min: 1,
        max: 600,
        suffix: 'meses',
      },
    ],
    calculate: v => compareLoans(v),
    render: renderLoan,
  },
};
