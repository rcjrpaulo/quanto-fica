import { arred, naoNeg } from './util.js';

/** Divisor mensal a partir das horas semanais (44h -> 220; 40h -> 200; 36h -> 180). */
export function divisorMensal(horasSemana, t) {
  return arred(naoNeg(horasSemana) * t.trabalho.semanasPorMesDivisor, 2);
}

function divisorDe(e, t) {
  const d = naoNeg(e.divisor);
  return d > 0 ? d : t.trabalho.divisorMensal;
}

/**
 * Reflexo das parcelas variáveis no descanso semanal remunerado (DSR).
 * metodo "sexto": um sexto do total (regra dos dois repousos semanais, Portaria MTE 2.041/2026).
 * metodo "dias": (total ÷ dias úteis do mês) × domingos e feriados (cálculo tradicional da Lei 605/1949).
 */
export function dsr(total, e, t) {
  const metodo = e.dsrMetodo === 'sexto' || e.dsrMetodo === 'dias' ? e.dsrMetodo : t.trabalho.dsrMetodo;
  if (metodo === 'sexto') return { metodo, valor: arred(naoNeg(total) / t.trabalho.dsrDivisorSemanal) };
  const u = naoNeg(e.diasUteis);
  const valor = u > 0 ? arred((naoNeg(total) / u) * naoNeg(e.diasDescanso)) : 0;
  return { metodo: 'dias', valor };
}

/** Hora extra com adicional de 50% e de 100% e o reflexo no descanso semanal remunerado (DSR). */
export function horaExtra(e, t) {
  const salario = naoNeg(e.salario);
  const divisor = divisorDe(e, t);
  const hora = salario / divisor;
  const ad50 =
    e.percentual50 !== undefined && e.percentual50 !== '' && e.percentual50 !== null
      ? naoNeg(e.percentual50)
      : t.trabalho.adicionalHoraExtra;
  const ad100 = t.trabalho.adicionalHoraExtra100;
  const h50 = naoNeg(e.horas50);
  const h100 = naoNeg(e.horas100);
  const valorHora50 = hora * (1 + ad50);
  const valorHora100 = hora * (1 + ad100);
  const total50 = arred(valorHora50 * h50);
  const total100 = arred(valorHora100 * h100);
  const totalHoras = arred(total50 + total100);
  const diasUteis = naoNeg(e.diasUteis);
  const diasDescanso = naoNeg(e.diasDescanso);
  const r = dsr(totalHoras, e, t);
  const reflexo = r.valor;
  return {
    salario: arred(salario),
    divisor,
    valorHora: arred(hora),
    valorHoraExato: hora,
    adicional50: ad50,
    adicional100: ad100,
    valorHora50: arred(valorHora50),
    valorHora100: arred(valorHora100),
    horas50: h50,
    horas100: h100,
    total50,
    total100,
    totalHoras,
    diasUteis,
    diasDescanso,
    dsrMetodo: r.metodo,
    dsr: reflexo,
    total: arred(totalHoras + reflexo),
    salarioComExtras: arred(salario + totalHoras + reflexo),
  };
}

/**
 * Adicional noturno do trabalhador urbano: percentual sobre a hora normal para o trabalho entre 22h e 5h.
 * A hora noturna tem 52min30s, então cada hora de relógio vale 60/52,5 horas pagas.
 */
export function adicionalNoturno(e, t) {
  const salario = naoNeg(e.salario);
  const divisor = divisorDe(e, t);
  const hora = salario / divisor;
  const percentual =
    e.percentual !== undefined && e.percentual !== '' && e.percentual !== null
      ? naoNeg(e.percentual)
      : t.trabalho.adicionalNoturno;
  const horasRelogio = naoNeg(e.horasNoturnas);
  const fator = e.horaReduzida === false ? 1 : 60 / t.trabalho.minutosHoraNoturna;
  const horasPagas = horasRelogio * fator;
  const adicional = arred(hora * percentual * horasPagas);
  const diasUteis = naoNeg(e.diasUteis);
  const diasDescanso = naoNeg(e.diasDescanso);
  const r = dsr(adicional, e, t);
  const reflexo = r.valor;
  return {
    salario: arred(salario),
    divisor,
    valorHora: arred(hora),
    percentual,
    horasRelogio,
    fator,
    horasPagas: arred(horasPagas),
    valorAdicionalHora: arred(hora * percentual),
    adicional,
    diasUteis,
    diasDescanso,
    dsrMetodo: r.metodo,
    dsr: reflexo,
    total: arred(adicional + reflexo),
    salarioComAdicional: arred(salario + adicional + reflexo),
  };
}

/** Valor da hora e do dia de trabalho de um mensalista. */
export function valorHoraDia(e, t) {
  const salario = naoNeg(e.salario);
  const horasSemana = naoNeg(e.horasSemana) || t.trabalho.jornadaSemanal;
  const diasSemana = Math.min(7, Math.max(1, naoNeg(e.diasSemana) || 5));
  const divisor = divisorMensal(horasSemana, t);
  const hora = divisor > 0 ? salario / divisor : 0;
  const horasDia = horasSemana / diasSemana;
  return {
    salario: arred(salario),
    horasSemana,
    diasSemana,
    divisor,
    valorHora: arred(hora),
    valorDia: arred(salario / 30),
    horasPorDia: arred(horasDia),
    valorDiaTrabalhado: arred(hora * horasDia),
    valorMinuto: arred(hora / 60, 4),
    valorHoraExtra50: arred(hora * (1 + t.trabalho.adicionalHoraExtra)),
    valorHoraExtra100: arred(hora * (1 + t.trabalho.adicionalHoraExtra100)),
  };
}
