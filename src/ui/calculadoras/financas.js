// Calculadoras de dinheiro e juros.
import { comparaFinanciamento, jurosCompostos } from '../../calc/financas.js';
import { mostraFinanciamento, mostraJuros } from '../render.js';

export const DE_FINANCAS = {
  'juros-compostos': {
    nome: 'Juros compostos',
    curto: 'Quanto rende um valor com aportes mensais.',
    categoria: 'financas',
    campos: [
      { nome: 'inicial', rotulo: 'Valor inicial', tipo: 'dinheiro', padrao: '1.000,00' },
      { nome: 'aporte', rotulo: 'Aporte por mês', tipo: 'dinheiro', padrao: '300,00' },
      { nome: 'taxa', rotulo: 'Taxa de juros', tipo: 'percentual', padrao: '10', obrigatorio: true },
      {
        nome: 'periodoTaxa',
        rotulo: 'A taxa é',
        tipo: 'select',
        padrao: 'ano',
        opcoes: [
          { valor: 'ano', rotulo: 'ao ano' },
          { valor: 'mes', rotulo: 'ao mês' },
        ],
      },
      { nome: 'prazo', rotulo: 'Prazo', tipo: 'inteiro', padrao: 10, min: 1, max: 1200 },
      {
        nome: 'unidadePrazo',
        rotulo: 'O prazo está em',
        tipo: 'select',
        padrao: 'anos',
        opcoes: [
          { valor: 'anos', rotulo: 'anos' },
          { valor: 'meses', rotulo: 'meses' },
        ],
      },
    ],
    calcular: v => jurosCompostos({ ...v, meses: v.unidadePrazo === 'anos' ? (v.prazo || 0) * 12 : v.prazo }),
    mostrar: mostraJuros,
  },
  'financiamento-price-sac': {
    nome: 'Financiamento: Price x SAC',
    curto: 'Parcelas, juros totais e a tabela mês a mês nos dois sistemas.',
    categoria: 'financas',
    campos: [
      { nome: 'valor', rotulo: 'Valor financiado', tipo: 'dinheiro', padrao: '200.000,00', obrigatorio: true },
      { nome: 'taxa', rotulo: 'Taxa de juros', tipo: 'percentual', padrao: '11', obrigatorio: true },
      {
        nome: 'periodoTaxa',
        rotulo: 'A taxa é',
        tipo: 'select',
        padrao: 'ano',
        opcoes: [
          { valor: 'ano', rotulo: 'ao ano' },
          { valor: 'mes', rotulo: 'ao mês' },
        ],
      },
      { nome: 'meses', rotulo: 'Prazo', tipo: 'inteiro', padrao: 240, min: 1, max: 600, sufixo: 'meses' },
    ],
    calcular: v => comparaFinanciamento(v),
    mostrar: mostraFinanciamento,
  },
};
