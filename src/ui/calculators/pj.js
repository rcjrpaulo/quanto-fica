// Calculators for PJ and MEI (self-employed workers).
import { MEI_ACTIVITIES, meiDas, meiLimit } from '../../calc/mei.js';
import { cltPj } from '../../calc/cltpj.js';
import { renderCltPj, renderMei, MONTH_NAMES } from '../render.js';
import { dependents, options } from './fields.js';

/** Public values of the MEI's "atividade" parameter (see src/ui/params.js). */
const ACTIVITY_PARAMS = { commerce: 'comercio', services: 'servicos', both: 'ambos' };

export const SELF_EMPLOYED_CALCULATORS = {
  'clt-x-pj': {
    name: 'CLT x PJ',
    short: 'Comparação com Simples Nacional, fator R e benefícios.',
    category: 'pj',
    featured: true,
    sections: ['inss', 'irrf'],
    fields: [
      {
        name: 'salary',
        param: 'salario',
        label: 'Salário bruto na proposta CLT',
        type: 'money',
        defaultValue: '8.000,00',
        required: true,
      },
      {
        name: 'benefits',
        param: 'beneficios',
        label: 'Benefícios CLT por mês',
        type: 'money',
        defaultValue: '1.000,00',
        help: 'Vale-refeição, vale-alimentação, plano de saúde pago pela empresa, PLR dividida por 12 etc.',
      },
      {
        name: 'revenue',
        param: 'faturamento',
        label: 'Valor mensal da proposta PJ (nota fiscal)',
        type: 'money',
        defaultValue: '12.000,00',
        required: true,
      },
      {
        name: 'activity',
        param: 'atividade',
        label: 'Tipo de serviço',
        type: 'select',
        defaultValue: 'factor-r',
        options: [
          {
            value: 'factor-r',
            param: 'fator-r',
            label: 'Sujeito ao fator R (TI, engenharia, consultoria, saúde, publicidade…)',
          },
          {
            value: 'annex-iii',
            param: 'anexo-iii',
            label: 'Sempre no Anexo III (contabilidade, agência de viagens, manutenção…)',
          },
        ],
      },
      { name: 'accountant', param: 'contador', label: 'Contador por mês', type: 'money', defaultValue: '350,00' },
      {
        name: 'proLabore',
        param: 'proLabore',
        label: 'Pró-labore',
        type: 'money',
        defaultValue: '',
        advanced: true,
        help: 'Vazio = automático: o site escolhe o que deixa mais dinheiro (mínimo de um salário mínimo).',
      },
      {
        name: 'otherCosts',
        param: 'outrosCustos',
        label: 'Outros custos mensais do PJ',
        type: 'money',
        defaultValue: '',
        advanced: true,
        help: 'Plano de saúde próprio, certificado digital, taxas, equipamentos.',
      },
      {
        name: 'billedMonths',
        param: 'mesesFaturados',
        label: 'Meses faturados por ano',
        type: 'integer',
        defaultValue: 12,
        min: 1,
        max: 12,
        advanced: true,
        help: 'Use 11 para simular um mês de férias sem receber.',
      },
      { ...dependents, advanced: true },
    ],
    calculate: (v, t) => cltPj(v, t),
    render: renderCltPj,
  },
  mei: {
    name: 'DAS do MEI',
    short: 'Valor do boleto mensal por atividade e limite de faturamento.',
    category: 'pj',
    sections: ['mei'],
    fields: [
      {
        name: 'activity',
        param: 'atividade',
        label: 'Atividade',
        type: 'select',
        defaultValue: 'services',
        options: options(MEI_ACTIVITIES, ACTIVITY_PARAMS),
      },
      {
        name: 'trucker',
        param: 'caminhoneiro',
        label: 'MEI Caminhoneiro (transportador autônomo de cargas)',
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'openingMonth',
        param: 'mesAbertura',
        label: 'Quando o MEI foi aberto',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Em ano anterior (limite cheio)' },
          ...MONTH_NAMES.map((m, i) => ({ value: String(i + 1), label: `Neste ano, em ${m}` })),
        ],
      },
      { name: 'billed', param: 'faturado', label: 'Quanto já faturou neste ano', type: 'money', defaultValue: '' },
    ],
    calculate: (v, t) => ({ das: meiDas(v, t), limit: meiLimit(v, t) }),
    render: renderMei,
  },
};
