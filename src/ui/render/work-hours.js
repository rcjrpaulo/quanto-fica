// Result screens for work hours: overtime, night shift premium and hourly pay.
import { brl, num, pct } from '../../calc/util.js';
import { error, note, receipt, resultHeader } from './parts.js';

export function renderOvertime(r, t) {
  if (r.salary <= 0) return error('Informe o salário bruto.');
  let h = resultHeader(
    'Total de horas extras com DSR',
    brl(r.total),
    `hora normal de ${brl(r.hourlyRate)} (salário ÷ ${num(r.divisor, 0)})`
  );
  h += receipt('Conta', [
    ['Valor da hora normal', brl(r.hourlyRate), { type: 'info', detail: `${brl(r.salary)} ÷ ${num(r.divisor, 0)}` }],
    r.hours50 > 0 && [
      `${num(r.hours50, 2)} h com ${pct(r.premiumRate50)}`,
      brl(r.total50),
      { type: 'plus', detail: `${brl(r.hourlyRate50)} por hora` },
    ],
    r.hours100 > 0 && [
      `${num(r.hours100, 2)} h com ${pct(r.premiumRate100)}`,
      brl(r.total100),
      { type: 'plus', detail: `${brl(r.hourlyRate100)} por hora` },
    ],
    [
      'Reflexo no descanso semanal (DSR)',
      brl(r.dsr),
      {
        type: 'plus',
        detail:
          r.dsrMethod === 'sixth'
            ? `1/${t.labor.dsrWeeklyDivisor} das horas extras`
            : `${brl(r.totalOvertime)} ÷ ${num(r.workingDays, 0)} dias úteis × ${num(r.restDays, 0)} descansos`,
      },
    ],
    ['Total a receber pelas horas extras', brl(r.total), { type: 'total' }],
    ['Salário + horas extras (bruto)', brl(r.salaryWithOvertime), { type: 'info' }],
  ]);
  h += note(
    'O valor é bruto: horas extras e DSR entram na base do INSS, do IR e do FGTS. Para ver o líquido, some ao salário e use a calculadora de salário líquido.'
  );
  return h;
}

export function renderNightShiftPremium(r, t) {
  if (r.salary <= 0) return error('Informe o salário bruto.');
  let h = resultHeader(
    'Adicional noturno com DSR',
    brl(r.total),
    `${pct(r.percentage)} sobre a hora de ${brl(r.hourlyRate)}`
  );
  h += receipt('Conta', [
    ['Valor da hora normal', brl(r.hourlyRate), { type: 'info', detail: `${brl(r.salary)} ÷ ${num(r.divisor, 0)}` }],
    ['Horas noturnas no relógio', num(r.clockHours, 2) + ' h', { type: 'info', detail: 'entre 22h e 5h' }],
    [
      'Horas noturnas pagas',
      num(r.paidHours, 2) + ' h',
      {
        type: 'info',
        detail: r.factor > 1 ? `hora reduzida: × 60 ÷ ${num(t.labor.nightHourMinutes, 1)}` : 'sem hora reduzida',
      },
    ],
    [
      `Adicional de ${pct(r.percentage)}`,
      brl(r.additional),
      { type: 'plus', detail: `${brl(r.hourlyPremium)} por hora paga` },
    ],
    [
      'Reflexo no descanso semanal (DSR)',
      brl(r.dsr),
      {
        type: 'plus',
        detail:
          r.dsrMethod === 'sixth'
            ? `1/${t.labor.dsrWeeklyDivisor} do adicional`
            : `÷ ${num(r.workingDays, 0)} dias úteis × ${num(r.restDays, 0)} descansos`,
      },
    ],
    ['Total do adicional noturno', brl(r.total), { type: 'total' }],
    ['Salário + adicional (bruto)', brl(r.salaryWithPremium), { type: 'info' }],
  ]);
  h += note(
    'Regra do trabalhador urbano (CLT, art. 73). No trabalho rural o adicional é de 25% e o horário noturno é outro; convenções coletivas podem prever percentuais maiores.'
  );
  return h;
}

export function renderHourlyPay(r, t) {
  if (r.salary <= 0) return error('Informe o salário bruto.');
  let h = resultHeader(
    'Valor da sua hora de trabalho',
    brl(r.hourlyRate),
    `${brl(r.salary)} ÷ ${num(r.divisor, 0)} horas por mês`
  );
  h += receipt('Detalhes', [
    [
      'Divisor mensal',
      num(r.divisor, 0) + ' h',
      { type: 'info', detail: `${num(r.hoursPerWeek, 0)} h por semana × ${t.labor.weeksPerMonthDivisor}` },
    ],
    ['Valor da hora', brl(r.hourlyRate), { type: 'total' }],
    ['Valor do minuto', 'R$\u00a0' + num(r.minutePay, 4), { type: 'info' }],
    [
      'Valor do dia (salário ÷ 30)',
      brl(r.dailyPay),
      { type: 'info', detail: 'usado em saldo de salário, férias e faltas' },
    ],
    [`Valor de um dia trabalhado (${num(r.hoursPerDay, 2)} h)`, brl(r.workedDayPay), { type: 'info' }],
    [`Hora extra com ${pct(t.labor.overtimeRate)}`, brl(r.overtimeHourlyRate50), { type: 'info' }],
    [`Hora extra com ${pct(t.labor.overtimeRate100)}`, brl(r.overtimeHourlyRate100), { type: 'info' }],
  ]);
  return h;
}
