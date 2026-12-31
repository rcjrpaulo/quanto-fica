// Calculadoras de PJ e MEI.
import { ATIVIDADES_MEI, dasMei, limiteMei } from '../../calc/mei.js';
import { cltPj } from '../../calc/cltpj.js';
import { mostraCltPj, mostraMei, NOMES_MES } from '../render.js';
import { dependentes, opcoes } from './campos.js';

export const DE_PJ = {
  'clt-x-pj': {
    nome: 'CLT x PJ',
    curto: 'Comparação com Simples Nacional, fator R e benefícios.',
    categoria: 'pj',
    destaque: true,
    secoes: ['inss', 'irrf'],
    campos: [
      {
        nome: 'salario',
        rotulo: 'Salário bruto na proposta CLT',
        tipo: 'dinheiro',
        padrao: '8.000,00',
        obrigatorio: true,
      },
      {
        nome: 'beneficios',
        rotulo: 'Benefícios CLT por mês',
        tipo: 'dinheiro',
        padrao: '1.000,00',
        ajuda: 'Vale-refeição, vale-alimentação, plano de saúde pago pela empresa, PLR dividida por 12 etc.',
      },
      {
        nome: 'faturamento',
        rotulo: 'Valor mensal da proposta PJ (nota fiscal)',
        tipo: 'dinheiro',
        padrao: '12.000,00',
        obrigatorio: true,
      },
      {
        nome: 'atividade',
        rotulo: 'Tipo de serviço',
        tipo: 'select',
        padrao: 'fator-r',
        opcoes: [
          { valor: 'fator-r', rotulo: 'Sujeito ao fator R (TI, engenharia, consultoria, saúde, publicidade…)' },
          { valor: 'anexo-iii', rotulo: 'Sempre no Anexo III (contabilidade, agência de viagens, manutenção…)' },
        ],
      },
      { nome: 'contador', rotulo: 'Contador por mês', tipo: 'dinheiro', padrao: '350,00' },
      {
        nome: 'proLabore',
        rotulo: 'Pró-labore',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
        ajuda: 'Vazio = automático: o site escolhe o que deixa mais dinheiro (mínimo de um salário mínimo).',
      },
      {
        nome: 'outrosCustos',
        rotulo: 'Outros custos mensais do PJ',
        tipo: 'dinheiro',
        padrao: '',
        avancado: true,
        ajuda: 'Plano de saúde próprio, certificado digital, taxas, equipamentos.',
      },
      {
        nome: 'mesesFaturados',
        rotulo: 'Meses faturados por ano',
        tipo: 'inteiro',
        padrao: 12,
        min: 1,
        max: 12,
        avancado: true,
        ajuda: 'Use 11 para simular um mês de férias sem receber.',
      },
      { ...dependentes, avancado: true },
    ],
    calcular: (v, t) => cltPj(v, t),
    mostrar: mostraCltPj,
  },
  mei: {
    nome: 'DAS do MEI',
    curto: 'Valor do boleto mensal por atividade e limite de faturamento.',
    categoria: 'pj',
    secoes: ['mei'],
    campos: [
      { nome: 'atividade', rotulo: 'Atividade', tipo: 'select', padrao: 'servicos', opcoes: opcoes(ATIVIDADES_MEI) },
      {
        nome: 'caminhoneiro',
        rotulo: 'MEI Caminhoneiro (transportador autônomo de cargas)',
        tipo: 'checkbox',
        padrao: false,
      },
      {
        nome: 'mesAbertura',
        rotulo: 'Quando o MEI foi aberto',
        tipo: 'select',
        padrao: '0',
        opcoes: [
          { valor: '0', rotulo: 'Em ano anterior (limite cheio)' },
          ...NOMES_MES.map((m, i) => ({ valor: String(i + 1), rotulo: `Neste ano, em ${m}` })),
        ],
      },
      { nome: 'faturado', rotulo: 'Quanto já faturou neste ano', tipo: 'dinheiro', padrao: '' },
    ],
    calcular: (v, t) => ({ das: dasMei(v, t), limite: limiteMei(v, t) }),
    mostrar: mostraMei,
  },
};
