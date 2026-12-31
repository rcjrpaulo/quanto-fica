// Calculadoras de salário e descontos.
import { inssContribuinte, inssEmpregado, PLANOS_INSS } from '../../calc/inss.js';
import { irrfMensal } from '../../calc/irrf.js';
import { brutoParaLiquido, salarioLiquido } from '../../calc/salario.js';
import { decimoTerceiro } from '../../calc/decimo.js';
import { ferias } from '../../calc/ferias.js';
import { reajuste } from '../../calc/financas.js';
import {
  mostraDecimo,
  mostraFerias,
  mostraInss,
  mostraIrrf,
  mostraReajuste,
  mostraSalarioBruto,
  mostraSalarioLiquido,
} from '../render.js';
import { dependentes, mediaVariaveis, opcoes } from './campos.js';

export const DE_SALARIO = {
  'salario-liquido': {
    nome: 'Salário líquido',
    curto: 'Do bruto ao que cai na conta, com cada faixa de INSS e IR.',
    categoria: 'salario',
    destaque: true,
    secoes: ['inss', 'irrf'],
    campos: [
      { nome: 'bruto', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '5.000,00', obrigatorio: true },
      dependentes,
      {
        nome: 'pensao',
        rotulo: 'Pensão alimentícia descontada em folha',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
        ajuda: 'Pensão fixada pela Justiça ou em escritura. Reduz a base do IR.',
      },
      {
        nome: 'outrosDescontos',
        rotulo: 'Outros descontos',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
        ajuda:
          'Vale-transporte (até 6% do salário), plano de saúde, mensalidade sindical etc. Não mudam o INSS nem o IR.',
      },
    ],
    calcular: (v, t) => salarioLiquido(v, t),
    mostrar: mostraSalarioLiquido,
  },
  'salario-bruto': {
    nome: 'Salário bruto a partir do líquido',
    curto: 'Quanto pedir de bruto para receber o líquido que você quer.',
    categoria: 'salario',
    secoes: ['inss', 'irrf'],
    campos: [
      { nome: 'liquido', rotulo: 'Salário líquido desejado', tipo: 'dinheiro', padrao: '4.000,00', obrigatorio: true },
      dependentes,
      {
        nome: 'pensao',
        rotulo: 'Pensão alimentícia descontada em folha',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
      },
      { nome: 'outrosDescontos', rotulo: 'Outros descontos', tipo: 'dinheiro', padrao: '', avancado: true },
    ],
    calcular: (v, t) => brutoParaLiquido(v, t),
    mostrar: mostraSalarioBruto,
  },
  ferias: {
    nome: 'Férias',
    curto: 'Valor das férias com 1/3, venda de dias e adiantamento do 13º.',
    categoria: 'salario',
    destaque: true,
    secoes: ['inss', 'irrf'],
    campos: [
      { nome: 'salario', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '3.000,00', obrigatorio: true },
      {
        nome: 'dias',
        rotulo: 'Dias de férias que vai tirar',
        tipo: 'inteiro',
        padrao: 30,
        min: 5,
        max: 30,
        ajuda: 'Se vender 10 dias, o máximo de descanso é 20.',
      },
      {
        nome: 'abonoDias',
        rotulo: 'Vender dias (abono pecuniário)',
        tipo: 'select',
        padrao: '0',
        opcoes: [
          { valor: '0', rotulo: 'Não vender' },
          { valor: '10', rotulo: 'Vender 10 dias (1/3 das férias)' },
        ],
      },
      {
        nome: 'adiantar13',
        rotulo: 'Receber junto a 1ª parcela do 13º',
        tipo: 'checkbox',
        padrao: false,
        ajuda: 'Precisa ser pedido à empresa em janeiro.',
      },
      dependentes,
      mediaVariaveis,
      {
        nome: 'pensao',
        rotulo: 'Pensão alimentícia descontada em folha',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
      },
    ],
    calcular: (v, t) => ferias(v, t),
    mostrar: mostraFerias,
  },
  'decimo-terceiro': {
    nome: '13º salário',
    curto: '1ª e 2ª parcelas, proporcional aos meses trabalhados.',
    categoria: 'salario',
    destaque: true,
    secoes: ['inss', 'irrf'],
    campos: [
      { nome: 'salario', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '3.000,00', obrigatorio: true },
      {
        nome: 'meses',
        rotulo: 'Meses trabalhados no ano',
        tipo: 'select',
        padrao: '12',
        opcoes: Array.from({ length: 12 }, (_, i) => ({
          valor: String(12 - i),
          rotulo: 12 - i === 12 ? '12 (o ano todo)' : String(12 - i),
        })),
        ajuda: 'Mês com 15 dias ou mais de trabalho conta como mês inteiro.',
      },
      dependentes,
      mediaVariaveis,
      { nome: 'pensao', rotulo: 'Pensão alimentícia descontada do 13º', tipo: 'dinheiro', padrao: '', avancado: true },
    ],
    calcular: (v, t) => decimoTerceiro(v, t),
    mostrar: mostraDecimo,
  },
  inss: {
    nome: 'INSS',
    curto: 'Desconto do empregado por faixa e contribuição de autônomo.',
    categoria: 'salario',
    secoes: ['inss'],
    campos: [
      { nome: 'plano', rotulo: 'Quem contribui', tipo: 'select', padrao: 'empregado', opcoes: opcoes(PLANOS_INSS) },
      {
        nome: 'base',
        rotulo: 'Salário ou valor sobre o qual vai contribuir',
        tipo: 'dinheiro',
        padrao: '3.000,00',
        obrigatorio: true,
      },
    ],
    calcular: (v, t) => ({
      plano: v.plano,
      resultado: v.plano === 'empregado' ? inssEmpregado(v.base, t) : inssContribuinte(v.base, v.plano, t),
    }),
    mostrar: mostraInss,
  },
  irrf: {
    nome: 'Imposto de Renda na fonte (IRRF)',
    curto: 'IR do mês com a isenção até R$ 5 mil e a redução até R$ 7.350.',
    categoria: 'salario',
    secoes: ['irrf', 'inss'],
    campos: [
      {
        nome: 'rendimento',
        rotulo: 'Rendimento bruto tributável do mês',
        tipo: 'dinheiro',
        padrao: '6.000,00',
        obrigatorio: true,
      },
      {
        nome: 'inss',
        rotulo: 'INSS descontado',
        tipo: 'dinheiro',
        padrao: '',
        ajuda: 'Se deixar vazio, o site calcula o INSS de empregado sobre o rendimento.',
      },
      dependentes,
      { nome: 'pensao', rotulo: 'Pensão alimentícia', tipo: 'dinheiro', padrao: '', avancado: true },
      {
        nome: 'outrasDeducoes',
        rotulo: 'Outras deduções (previdência privada patrocinada etc.)',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
      },
    ],
    calcular: (v, t) =>
      irrfMensal(
        { ...v, inss: v.inss === undefined || v.inss === '' ? inssEmpregado(v.rendimento, t).valor : v.inss },
        t
      ),
    mostrar: mostraIrrf,
  },
  'reajuste-salarial': {
    nome: 'Reajuste e aumento salarial',
    curto: 'Novo salário com o percentual, ou o percentual entre dois salários.',
    categoria: 'salario',
    secoes: ['inss', 'irrf'],
    campos: [
      { nome: 'atual', rotulo: 'Salário bruto atual', tipo: 'dinheiro', padrao: '3.000,00', obrigatorio: true },
      {
        nome: 'percentual',
        rotulo: 'Percentual de reajuste',
        tipo: 'percentual',
        padrao: '5',
        ajuda: 'Use número negativo para simular redução.',
      },
      {
        nome: 'novo',
        rotulo: 'Ou informe o novo salário',
        tipo: 'dinheiro',
        padrao: '',
        ajuda: 'Se preencher, o site calcula o percentual de aumento.',
      },
    ],
    calcular: (v, t) => {
      const r = reajuste(v);
      return {
        ...r,
        liquidoAtual: salarioLiquido({ bruto: r.atual }, t).liquido,
        liquidoNovo: salarioLiquido({ bruto: r.novo }, t).liquido,
      };
    },
    mostrar: mostraReajuste,
  },
};
