// Definição de cada calculadora: campos do formulário, como calcular e como mostrar.
// Usado pelo build (gera o formulário e o exemplo inicial) e pelo navegador (resultado ao vivo).
import { parseNumero } from '../calc/util.js';
import { lerData, iso, somaMeses, somaDias } from '../calc/datas.js';
import { jornadaVigente } from '../calc/tabelas.js';
import { inssEmpregado, inssContribuinte, PLANOS_INSS } from '../calc/inss.js';
import { irrfMensal } from '../calc/irrf.js';
import { salarioLiquido, brutoParaLiquido } from '../calc/salario.js';
import { decimoTerceiro } from '../calc/decimo.js';
import { ferias } from '../calc/ferias.js';
import { rescisao, TIPOS_RESCISAO, TIPOS_AVISO, avisosPermitidos } from '../calc/rescisao.js';
import { horaExtra, adicionalNoturno, valorHoraDia } from '../calc/jornada.js';
import { fgtsAcumulado } from '../calc/fgts.js';
import { seguroDesemprego } from '../calc/seguro.js';
import { dasMei, limiteMei, ATIVIDADES_MEI } from '../calc/mei.js';
import { jurosCompostos, comparaFinanciamento, reajuste } from '../calc/financas.js';
import { cltPj } from '../calc/cltpj.js';
import {
  mostraSalarioLiquido,
  mostraSalarioBruto,
  mostraDecimo,
  mostraFerias,
  mostraRescisao,
  mostraHoraExtra,
  mostraAdicionalNoturno,
  mostraValorHora,
  mostraFgts,
  mostraSeguro,
  mostraInss,
  mostraIrrf,
  mostraCltPj,
  mostraMei,
  mostraJuros,
  mostraFinanciamento,
  mostraReajuste,
  NOMES_MES,
} from './render.js';
import { dataValida } from './seguro.js';

const LIMITE_NUMERO = 1e12;

const opcoes = obj => Object.entries(obj).map(([valor, rotulo]) => ({ valor, rotulo }));
const dependentes = {
  nome: 'dependentes',
  rotulo: 'Dependentes no Imposto de Renda',
  tipo: 'inteiro',
  padrao: 0,
  min: 0,
  max: 20,
  ajuda: 'Filhos e outros dependentes declarados à empresa.',
};
const mediaVariaveis = {
  nome: 'mediaVariaveis',
  rotulo: 'Média mensal de horas extras, comissões e adicionais',
  tipo: 'dinheiro',
  padrao: '',
  avancado: true,
  ajuda: 'Se você recebe valores variáveis com frequência, a média entra na conta.',
};
const divisores = [
  { valor: '220', rotulo: '220 (jornada de 44 h semanais, até 15/12/2026)' },
  { valor: '210', rotulo: '210 (jornada de 42 h, de 16/12/2026 a 15/12/2027)' },
  { valor: '200', rotulo: '200 (jornada de 40 h)' },
  { valor: '180', rotulo: '180 (jornada de 36 h)' },
  { valor: '150', rotulo: '150 (jornada de 30 h)' },
];
const camposDsr = [
  {
    nome: 'dsrMetodo',
    rotulo: 'Como calcular o reflexo no descanso (DSR)',
    tipo: 'select',
    padrao: c => jornadaVigente(c.t, c.hoje).dsrMetodo,
    opcoes: [
      { valor: 'sexto', rotulo: '1/6 do valor (regra com dois repousos semanais, desde 16/12/2026)' },
      { valor: 'dias', rotulo: 'Dias úteis × domingos e feriados do mês (cálculo tradicional)' },
    ],
  },
  {
    nome: 'diasUteis',
    rotulo: 'Dias úteis no mês (com sábados)',
    tipo: 'inteiro',
    padrao: 25,
    min: 1,
    max: 31,
    mostrarSe: { campo: 'dsrMetodo', em: ['dias'] },
  },
  {
    nome: 'diasDescanso',
    rotulo: 'Domingos e feriados no mês',
    tipo: 'inteiro',
    padrao: 5,
    min: 0,
    max: 15,
    mostrarSe: { campo: 'dsrMetodo', em: ['dias'] },
  },
];
const campoDivisor = {
  nome: 'divisor',
  rotulo: 'Divisor de horas do mês',
  tipo: 'select',
  padrao: c => String(jornadaVigente(c.t, c.hoje).divisorMensal),
  opcoes: divisores,
  ajuda:
    'A Emenda Constitucional 141/2026 reduziu a jornada: o divisor passou de 220 para 210 e será 200 a partir de 16/12/2027.',
};

export const CATEGORIAS = {
  salario: 'Salário e descontos',
  demissao: 'Demissão e direitos',
  jornada: 'Jornada e horas',
  pj: 'PJ e MEI',
  financas: 'Dinheiro e juros',
};

export const CALCULADORAS = {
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
  'hora-extra': {
    nome: 'Hora extra',
    curto: 'Horas a 50% e 100% com o reflexo no descanso semanal.',
    categoria: 'jornada',
    secoes: [],
    usaTabela: true,
    campos: [
      { nome: 'salario', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '2.500,00', obrigatorio: true },
      campoDivisor,
      { nome: 'horas50', rotulo: 'Horas extras com 50% (dias comuns)', tipo: 'numero', padrao: '10', sufixo: 'h' },
      {
        nome: 'horas100',
        rotulo: 'Horas extras com 100% (domingos e feriados)',
        tipo: 'numero',
        padrao: '0',
        sufixo: 'h',
      },
      ...camposDsr,
    ],
    calcular: (v, t) => horaExtra(v, t),
    mostrar: mostraHoraExtra,
  },
  'adicional-noturno': {
    nome: 'Adicional noturno',
    curto: '20% sobre as horas entre 22h e 5h, com hora reduzida e DSR.',
    categoria: 'jornada',
    secoes: [],
    usaTabela: true,
    campos: [
      { nome: 'salario', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '2.500,00', obrigatorio: true },
      campoDivisor,
      {
        nome: 'horasNoturnas',
        rotulo: 'Horas trabalhadas entre 22h e 5h no mês (no relógio)',
        tipo: 'numero',
        padrao: '70',
        sufixo: 'h',
      },
      { nome: 'horaReduzida', rotulo: 'Aplicar a hora noturna reduzida (52min30s)', tipo: 'checkbox', padrao: true },
      {
        nome: 'percentual',
        rotulo: 'Percentual do adicional',
        tipo: 'percentual',
        padrao: '20',
        avancado: true,
        ajuda: 'A CLT garante 20%. Convenções coletivas podem prever mais.',
      },
      ...camposDsr,
    ],
    calcular: (v, t) => adicionalNoturno(v, t),
    mostrar: mostraAdicionalNoturno,
  },
  'valor-hora': {
    nome: 'Valor da hora e do dia de trabalho',
    curto: 'Quanto vale sua hora, seu minuto e seu dia.',
    categoria: 'jornada',
    secoes: [],
    usaTabela: true,
    campos: [
      { nome: 'salario', rotulo: 'Salário bruto mensal', tipo: 'dinheiro', padrao: '3.000,00', obrigatorio: true },
      {
        nome: 'horasSemana',
        rotulo: 'Jornada semanal',
        tipo: 'select',
        padrao: c => String(jornadaVigente(c.t, c.hoje).jornadaSemanal),
        opcoes: [
          { valor: '44', rotulo: '44 horas (divisor 220)' },
          { valor: '42', rotulo: '42 horas (divisor 210)' },
          { valor: '40', rotulo: '40 horas (divisor 200)' },
          { valor: '36', rotulo: '36 horas (divisor 180)' },
          { valor: '30', rotulo: '30 horas (divisor 150)' },
        ],
      },
      {
        nome: 'diasSemana',
        rotulo: 'Dias trabalhados por semana',
        tipo: 'select',
        padrao: '5',
        opcoes: [
          { valor: '5', rotulo: '5 dias' },
          { valor: '6', rotulo: '6 dias' },
          { valor: '4', rotulo: '4 dias' },
        ],
      },
    ],
    calcular: (v, t) => valorHoraDia(v, t),
    mostrar: mostraValorHora,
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

/** Valor padrão de um campo (alguns dependem da data e da tabela). */
export function padraoDe(campo, ctx) {
  return typeof campo.padrao === 'function' ? campo.padrao(ctx) : campo.padrao;
}

/** Número digitado pela pessoa: só passa se for finito e de tamanho plausível. */
function numeroLimitado(x) {
  const n = parseNumero(x);
  return Number.isFinite(n) && Math.abs(n) <= LIMITE_NUMERO ? n : NaN;
}

/**
 * Converte os valores crus do formulário (texto) nos tipos que os cálculos esperam.
 * É também a validação: o que sai daqui é número, booleano, data AAAA-MM-DD válida ou uma das opções
 * declaradas no campo. Texto livre nunca passa adiante.
 */
export function lerValores(def, cru) {
  const v = {};
  const origem = cru || {};
  for (const c of def.campos) {
    const x = Object.prototype.hasOwnProperty.call(origem, c.nome) ? origem[c.nome] : undefined;
    switch (c.tipo) {
      case 'dinheiro':
      case 'numero': {
        const n = numeroLimitado(x);
        v[c.nome] = Number.isNaN(n) ? '' : n;
        break;
      }
      case 'inteiro': {
        const n = numeroLimitado(x);
        v[c.nome] = Number.isNaN(n) ? '' : Math.trunc(n);
        break;
      }
      case 'percentual': {
        const n = numeroLimitado(x);
        v[c.nome] = Number.isNaN(n) ? '' : n / 100;
        break;
      }
      case 'checkbox':
        v[c.nome] = x === true || x === '1' || x === 'on' || x === 'true';
        break;
      case 'data':
        v[c.nome] = dataValida(x) ? String(x) : '';
        break;
      case 'select': {
        const s = String(x);
        v[c.nome] = c.opcoes.some(o => o.valor === s) ? s : c.opcoes[0].valor;
        break;
      }
      default:
        v[c.nome] = '';
    }
  }
  return v;
}

/** Valores crus padrão de uma calculadora. */
export function valoresPadrao(def, ctx) {
  const cru = {};
  for (const c of def.campos) {
    const p = padraoDe(c, ctx);
    cru[c.nome] = c.tipo === 'checkbox' ? !!p : p === undefined || p === null ? '' : String(p);
  }
  return cru;
}

/** Um campo/opção está visível para os valores atuais? */
export function visivel(regra, cru) {
  return !regra || regra.em.includes(String(cru[regra.campo]));
}

/** Calcula e devolve o HTML do resultado. */
export function resultadoHtml(slug, cru, t, ctx) {
  const def = CALCULADORAS[slug];
  const v = lerValores(def, cru);
  const r = def.calcular(v, t, ctx);
  return def.mostrar(r, t, ctx);
}
