// Fields that appear in more than one calculator.
import { currentWorkHours } from '../../calc/tables.js';

/** Options of a select from { value: label }. `params` gives the public value of each one (see src/ui/params.js). */
export const options = (obj, params) =>
  Object.entries(obj).map(([value, label]) => ({ value, param: params[value], label }));

export const dependents = {
  name: 'dependents',
  param: 'dependentes',
  label: 'Dependentes no Imposto de Renda',
  type: 'integer',
  defaultValue: 0,
  min: 0,
  max: 20,
  help: 'Filhos e outros dependentes declarados à empresa.',
};
export const variablePayAverage = {
  name: 'variablePayAverage',
  param: 'mediaVariaveis',
  label: 'Média mensal de horas extras, comissões e adicionais',
  type: 'money',
  defaultValue: '',
  advanced: true,
  help: 'Se você recebe valores variáveis com frequência, a média entra na conta.',
};
const divisorOptions = [
  { value: '220', label: '220 (jornada de 44 h semanais, até 15/12/2026)' },
  { value: '210', label: '210 (jornada de 42 h, de 16/12/2026 a 15/12/2027)' },
  { value: '200', label: '200 (jornada de 40 h)' },
  { value: '180', label: '180 (jornada de 36 h)' },
  { value: '150', label: '150 (jornada de 30 h)' },
];
export const dsrFields = [
  {
    name: 'dsrMethod',
    param: 'dsrMetodo',
    label: 'Como calcular o reflexo no descanso (DSR)',
    type: 'select',
    defaultValue: c => currentWorkHours(c.t, c.today).dsrMethod,
    options: [
      { value: 'sixth', param: 'sexto', label: '1/6 do valor (regra com dois repousos semanais, desde 16/12/2026)' },
      { value: 'days', param: 'dias', label: 'Dias úteis × domingos e feriados do mês (cálculo tradicional)' },
    ],
  },
  {
    name: 'workingDays',
    param: 'diasUteis',
    label: 'Dias úteis no mês (com sábados)',
    type: 'integer',
    defaultValue: 25,
    min: 1,
    max: 31,
    showIf: { field: 'dsrMethod', in: ['days'] },
  },
  {
    name: 'restDays',
    param: 'diasDescanso',
    label: 'Domingos e feriados no mês',
    type: 'integer',
    defaultValue: 5,
    min: 0,
    max: 15,
    showIf: { field: 'dsrMethod', in: ['days'] },
  },
];
export const divisorField = {
  name: 'divisor',
  param: 'divisor',
  label: 'Divisor de horas do mês',
  type: 'select',
  defaultValue: c => String(currentWorkHours(c.t, c.today).monthlyDivisor),
  options: divisorOptions,
  help: 'A Emenda Constitucional 141/2026 reduziu a jornada: o divisor passou de 220 para 210 e será 200 a partir de 16/12/2027.',
};
