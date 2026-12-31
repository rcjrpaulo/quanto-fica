// Calculadoras de jornada e horas.
import { jornadaVigente } from '../../calc/tabelas.js';
import { adicionalNoturno, horaExtra, valorHoraDia } from '../../calc/jornada.js';
import { mostraAdicionalNoturno, mostraHoraExtra, mostraValorHora } from '../render.js';
import { campoDivisor, camposDsr } from './campos.js';

export const DE_JORNADA = {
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
};
