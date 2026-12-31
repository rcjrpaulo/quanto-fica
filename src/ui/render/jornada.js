// Telas de resultado da jornada: hora extra, adicional noturno e valor da hora.
import { brl, num, pct } from '../../calc/util.js';
import { erro, nota, recibo, topo } from './pecas.js';

export function mostraHoraExtra(r, t) {
  if (r.salario <= 0) return erro('Informe o salário bruto.');
  let h = topo(
    'Total de horas extras com DSR',
    brl(r.total),
    `hora normal de ${brl(r.valorHora)} (salário ÷ ${num(r.divisor, 0)})`
  );
  h += recibo('Conta', [
    ['Valor da hora normal', brl(r.valorHora), { tipo: 'info', detalhe: `${brl(r.salario)} ÷ ${num(r.divisor, 0)}` }],
    r.horas50 > 0 && [
      `${num(r.horas50, 2)} h com ${pct(r.adicional50)}`,
      brl(r.total50),
      { tipo: 'mais', detalhe: `${brl(r.valorHora50)} por hora` },
    ],
    r.horas100 > 0 && [
      `${num(r.horas100, 2)} h com ${pct(r.adicional100)}`,
      brl(r.total100),
      { tipo: 'mais', detalhe: `${brl(r.valorHora100)} por hora` },
    ],
    [
      'Reflexo no descanso semanal (DSR)',
      brl(r.dsr),
      {
        tipo: 'mais',
        detalhe:
          r.dsrMetodo === 'sexto'
            ? `1/${t.trabalho.dsrDivisorSemanal} das horas extras`
            : `${brl(r.totalHoras)} ÷ ${num(r.diasUteis, 0)} dias úteis × ${num(r.diasDescanso, 0)} descansos`,
      },
    ],
    ['Total a receber pelas horas extras', brl(r.total), { tipo: 'total' }],
    ['Salário + horas extras (bruto)', brl(r.salarioComExtras), { tipo: 'info' }],
  ]);
  h += nota(
    'O valor é bruto: horas extras e DSR entram na base do INSS, do IR e do FGTS. Para ver o líquido, some ao salário e use a calculadora de salário líquido.'
  );
  return h;
}

export function mostraAdicionalNoturno(r, t) {
  if (r.salario <= 0) return erro('Informe o salário bruto.');
  let h = topo('Adicional noturno com DSR', brl(r.total), `${pct(r.percentual)} sobre a hora de ${brl(r.valorHora)}`);
  h += recibo('Conta', [
    ['Valor da hora normal', brl(r.valorHora), { tipo: 'info', detalhe: `${brl(r.salario)} ÷ ${num(r.divisor, 0)}` }],
    ['Horas noturnas no relógio', num(r.horasRelogio, 2) + ' h', { tipo: 'info', detalhe: 'entre 22h e 5h' }],
    [
      'Horas noturnas pagas',
      num(r.horasPagas, 2) + ' h',
      {
        tipo: 'info',
        detalhe: r.fator > 1 ? `hora reduzida: × 60 ÷ ${num(t.trabalho.minutosHoraNoturna, 1)}` : 'sem hora reduzida',
      },
    ],
    [
      `Adicional de ${pct(r.percentual)}`,
      brl(r.adicional),
      { tipo: 'mais', detalhe: `${brl(r.valorAdicionalHora)} por hora paga` },
    ],
    [
      'Reflexo no descanso semanal (DSR)',
      brl(r.dsr),
      {
        tipo: 'mais',
        detalhe:
          r.dsrMetodo === 'sexto'
            ? `1/${t.trabalho.dsrDivisorSemanal} do adicional`
            : `÷ ${num(r.diasUteis, 0)} dias úteis × ${num(r.diasDescanso, 0)} descansos`,
      },
    ],
    ['Total do adicional noturno', brl(r.total), { tipo: 'total' }],
    ['Salário + adicional (bruto)', brl(r.salarioComAdicional), { tipo: 'info' }],
  ]);
  h += nota(
    'Regra do trabalhador urbano (CLT, art. 73). No trabalho rural o adicional é de 25% e o horário noturno é outro; convenções coletivas podem prever percentuais maiores.'
  );
  return h;
}

export function mostraValorHora(r, t) {
  if (r.salario <= 0) return erro('Informe o salário bruto.');
  let h = topo(
    'Valor da sua hora de trabalho',
    brl(r.valorHora),
    `${brl(r.salario)} ÷ ${num(r.divisor, 0)} horas por mês`
  );
  h += recibo('Detalhes', [
    [
      'Divisor mensal',
      num(r.divisor, 0) + ' h',
      { tipo: 'info', detalhe: `${num(r.horasSemana, 0)} h por semana × ${t.trabalho.semanasPorMesDivisor}` },
    ],
    ['Valor da hora', brl(r.valorHora), { tipo: 'total' }],
    ['Valor do minuto', 'R$\u00a0' + num(r.valorMinuto, 4), { tipo: 'info' }],
    [
      'Valor do dia (salário ÷ 30)',
      brl(r.valorDia),
      { tipo: 'info', detalhe: 'usado em saldo de salário, férias e faltas' },
    ],
    [`Valor de um dia trabalhado (${num(r.horasPorDia, 2)} h)`, brl(r.valorDiaTrabalhado), { tipo: 'info' }],
    [`Hora extra com ${pct(t.trabalho.adicionalHoraExtra)}`, brl(r.valorHoraExtra50), { tipo: 'info' }],
    [`Hora extra com ${pct(t.trabalho.adicionalHoraExtra100)}`, brl(r.valorHoraExtra100), { tipo: 'info' }],
  ]);
  return h;
}
