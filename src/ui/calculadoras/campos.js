// Campos que aparecem em mais de uma calculadora.
import { jornadaVigente } from '../../calc/tabelas.js';

export const opcoes = obj => Object.entries(obj).map(([valor, rotulo]) => ({ valor, rotulo }));

export const dependentes = {
  nome: 'dependentes',
  rotulo: 'Dependentes no Imposto de Renda',
  tipo: 'inteiro',
  padrao: 0,
  min: 0,
  max: 20,
  ajuda: 'Filhos e outros dependentes declarados à empresa.',
};
export const mediaVariaveis = {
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
export const camposDsr = [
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
export const campoDivisor = {
  nome: 'divisor',
  rotulo: 'Divisor de horas do mês',
  tipo: 'select',
  padrao: c => String(jornadaVigente(c.t, c.hoje).divisorMensal),
  opcoes: divisores,
  ajuda:
    'A Emenda Constitucional 141/2026 reduziu a jornada: o divisor passou de 220 para 210 e será 200 a partir de 16/12/2027.',
};
