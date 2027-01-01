// Page with all the tables of the year and the official source of each number.
import { brl, shortBrl, num, pct } from '../../calc/util.js';
import { employeeInss } from '../../calc/inss.js';
import { meiDas } from '../../calc/mei.js';
import { esc, table } from '../../ui/render.js';
import { formatDateBr } from './common.js';

function source(f) {
  return f ? `<p class="source">Fonte: <a href="${esc(f.url)}" rel="noopener noreferrer">${esc(f.name)}</a></p>` : '';
}

function salaryAndInssTables(t) {
  const sm = t.minimumWage;
  let h = `<h3>Salário mínimo</h3>${table(['', 'Valor'], [['Mensal', brl(sm.monthly)], ['Por dia', brl(sm.daily)], [`Por hora${sm.hourlyAfterTransition ? ' (divisor ' + t.labor.monthlyDivisor + ')' : ''}`, brl(sm.hourly)], ...(sm.hourlyAfterTransition ? [[`Por hora a partir de ${formatDateBr(t.labor.transition.effectiveFrom)} (divisor ${t.labor.transition.monthlyDivisor})`, brl(sm.hourlyAfterTransition)]] : [])], { label: 'Salário mínimo ' + t.year })}${source(sm.source)}`;
  h += `<h3>INSS do empregado${t.inss.provisional ? ' — provisória' : ''}</h3>`;
  if (t.inss.provisional) h += `<p>${esc(t.inss.provisionalNote)}</p>`;
  h += table(
    ['Salário de contribuição', 'Alíquota', 'INSS acumulado no fim da faixa'],
    t.inss.brackets.map((f, i, a) => [
      i === 0 ? `até ${brl(f.upTo)}` : `de ${brl(a[i - 1].upTo + 0.01)} a ${brl(f.upTo)}`,
      pct(f.rate),
      brl(employeeInss(f.upTo, t).value),
    ]),
    { label: 'INSS ' + t.year }
  );
  h += `<p>Teto: ${brl(t.inss.ceiling)}. Desconto máximo: ${brl(employeeInss(t.inss.ceiling, t).value)}. Contribuinte individual e facultativo: ${pct(t.inss.individualContributor.standardRate)} (plano normal), ${pct(t.inss.individualContributor.simplifiedRate)} sobre o mínimo (simplificado) ou ${pct(t.inss.individualContributor.lowIncomeRate)} sobre o mínimo (baixa renda e MEI).</p>${source(t.inss.source)}`;
  return h;
}

function irrfTables(t) {
  const r = t.irrf.reduction;
  let h = `<h3>Imposto de Renda na fonte (mensal)</h3>${table(
    ['Base de cálculo', 'Alíquota', 'Parcela a deduzir'],
    t.irrf.brackets.map((f, i, a) => [
      i === 0
        ? `até ${brl(f.upTo)}`
        : f.upTo === null
          ? `acima de ${brl(a[i - 1].upTo)}`
          : `de ${brl(a[i - 1].upTo + 0.01)} a ${brl(f.upTo)}`,
      f.rate ? pct(f.rate) : 'isento',
      f.deduction ? brl(f.deduction) : '—',
    ]),
    { label: 'IRRF ' + t.year }
  )}<p>Dedução por dependente: ${brl(t.irrf.dependentDeduction)}. Desconto simplificado mensal: ${brl(t.irrf.simplifiedDeduction)}.</p>${source(t.irrf.source)}`;
  h += `<h3>Redução do IR (Lei 15.270/2025)</h3>${table(
    ['Rendimento tributável do mês', 'Redução do imposto'],
    [
      [`até ${brl(r.exemptionLimit)}`, `até ${brl(r.maxReduction)} (imposto zero)`],
      [
        `de ${brl(r.exemptionLimit + 0.01)} a ${brl(r.partialLimit)}`,
        `${brl(r.constant)} − (${num(r.coefficient, 6)} × rendimento)`,
      ],
      [`acima de ${brl(r.partialLimit)}`, 'sem redução'],
    ],
    { label: 'Redução do IR ' + t.year }
  )}${source(t.irrf.reductionSource)}`;
  return h;
}

function insuranceAndFgtsTables(t) {
  const sd = t.unemploymentInsurance;
  let h = `<h3>Seguro-desemprego${sd.provisional ? ' — provisória' : ''}</h3>`;
  if (sd.provisional) h += `<p>${esc(sd.provisionalNote)}</p>`;
  h += table(
    ['Média dos 3 últimos salários', 'Valor da parcela'],
    [
      [`até ${brl(sd.brackets[0].upTo)}`, `média × ${num(sd.brackets[0].factor, 1)}`],
      [
        `de ${brl(sd.brackets[0].upTo + 0.01)} a ${brl(sd.brackets[1].upTo)}`,
        `(média − ${brl(sd.brackets[0].upTo)}) × ${num(sd.brackets[1].factor, 1)} + ${brl(sd.brackets[1].add)}`,
      ],
      [`acima de ${brl(sd.brackets[1].upTo)}`, `${brl(sd.maximum)} (teto)`],
    ],
    { label: 'Seguro-desemprego ' + t.year }
  );
  h += `<p>Parcela mínima: ${brl(sd.minimum)}. Valores com centavos são arredondados para o real inteiro acima.</p>${source(sd.source)}`;
  h += `<h3>Salário-família${t.familyAllowance.provisional ? ' — provisório' : ''}</h3><p>Cota de ${brl(t.familyAllowance.allowance)} por filho de até 14 anos (ou inválido), para quem recebe até ${brl(t.familyAllowance.payLimit)} por mês.</p>${source(t.familyAllowance.source)}`;
  h += `<h3>FGTS</h3><p>Depósito de ${pct(t.fgts.rate)} do salário (${pct(t.fgts.apprenticeRate)} para aprendiz). Multa de ${pct(t.fgts.noCausePenalty)} na demissão sem justa causa e de ${pct(t.fgts.agreementPenalty)} no acordo, com saque de ${pct(t.fgts.agreementWithdrawal)} do saldo.</p>${table(
    ['Saldo', 'Alíquota', 'Parcela adicional'],
    t.fgts.birthdayWithdrawal.map((f, i, a) => [
      i === 0
        ? `até ${brl(f.upTo)}`
        : f.upTo === null
          ? `acima de ${brl(a[i - 1].upTo)}`
          : `de ${brl(a[i - 1].upTo + 0.01)} a ${brl(f.upTo)}`,
      pct(f.rate),
      f.additional ? brl(f.additional) : '—',
    ]),
    { caption: 'Saque-aniversário', label: 'Saque-aniversário' }
  )}${source(t.fgts.source)}`;
  return h;
}

function meiAndSimplesTables(t) {
  const m = t.mei;
  const s = t.simples;
  const das = (activity, trucker) => meiDas({ activity, trucker }, t);
  let h = `<h3>MEI${m.provisional ? ' — parte provisória' : ''}</h3>`;
  if (m.provisional) h += `<p>${esc(m.provisionalNote)}</p>`;
  h += table(
    ['Atividade', 'DAS mensal', ...(m.cbsIbs ? ['Com CBS + IBS'] : []), 'MEI Caminhoneiro'],
    [
      ['commerce', 'Comércio ou indústria'],
      ['services', 'Serviços'],
      ['both', 'Comércio e serviços'],
    ].map(([k, name]) => [
      name,
      brl(das(k).total),
      ...(m.cbsIbs ? [brl(das(k).totalWithCbsIbs)] : []),
      brl(das(k, true).total),
    ]),
    { label: 'DAS do MEI ' + t.year }
  );
  h += `<p>Limite de faturamento: ${brl(m.annualLimit)} por ano (${brl(m.monthlyLimit)} por mês no ano de abertura). MEI Caminhoneiro: ${brl(m.truckerAnnualLimit)}. Até ${m.maxEmployees} ${m.maxEmployees === 1 ? 'empregado' : 'empregados'}.</p>${source(m.source)}`;
  h += `<h3>Simples Nacional — Anexos III e V (serviços)</h3>${table(
    ['Receita bruta em 12 meses', 'Anexo III', 'Deduzir (III)', 'Anexo V', 'Deduzir (V)'],
    s.annexIII.map((f, i) => [
      `até ${shortBrl(f.upTo)}`,
      pct(f.rate),
      f.deduction ? shortBrl(f.deduction) : '—',
      pct(s.annexV[i].rate),
      s.annexV[i].deduction ? shortBrl(s.annexV[i].deduction) : '—',
    ]),
    { label: 'Simples Nacional ' + t.year }
  )}<p>Fator R: folha de pagamento (com pró-labore) dos últimos 12 meses ÷ receita dos últimos 12 meses. A partir de ${pct(s.factorR)}, as atividades do Anexo V são tributadas pelo Anexo III.</p>${source(s.source)}`;
  return h;
}

function workHoursTable(t) {
  const tr = t.labor;
  return `<h3>Jornada e adicionais</h3>${table(
    ['Regra', 'Valor'],
    [
      [
        'Jornada semanal máxima',
        `${tr.weeklyHours} horas` +
          (tr.transition
            ? `; ${tr.transition.weeklyHours} horas a partir de ${formatDateBr(tr.transition.effectiveFrom)}`
            : ''),
      ],
      [
        'Divisor do salário-hora',
        `${tr.monthlyDivisor}` +
          (tr.transition
            ? `; ${tr.transition.monthlyDivisor} a partir de ${formatDateBr(tr.transition.effectiveFrom)}`
            : ''),
      ],
      ['Hora extra', `no mínimo ${pct(tr.overtimeRate)} a mais`],
      ['Adicional noturno (urbano)', `${pct(tr.nightShiftPremium)}, hora de ${num(tr.nightHourMinutes, 1)} minutos`],
      [
        'Aviso prévio',
        `${t.noticePeriod.baseDays} dias + ${t.noticePeriod.daysPerYear} por ano completo, até ${t.noticePeriod.maxDays}`,
      ],
    ],
    { label: 'Jornada ' + t.year }
  )}${source(tr.source)}`;
}

function tablesBlock(t) {
  let h = `<section class="section" id="ano-${t.year}"><h2>Tabelas de ${t.year}${t.provisional ? ' (parte provisória)' : ''}</h2>`;
  if (t.provisional) h += `<div class="notice" role="note"><strong>Atenção:</strong> ${esc(t.provisionalNote)}</div>`;
  return (
    h +
    salaryAndInssTables(t) +
    irrfTables(t) +
    insuranceAndFgtsTables(t) +
    meiAndSimplesTables(t) +
    workHoursTable(t) +
    '</section>'
  );
}

export function tablesPage(site) {
  const { ctx } = site;
  const order = [ctx.year, ...ctx.years.filter(a => a !== ctx.year)];
  const body = `<article class="prose wide"><div class="intro"><h1>Tabelas de ${ctx.years.join(' e ')}: INSS, IR, salário mínimo, seguro-desemprego e MEI</h1><p class="lead">Todos os números que as calculadoras do ${esc(site.cfg.name)} usam, com a norma que fixou cada um. Conferidos em ${formatDateBr(ctx.t.checkedOn)}.</p></div>
<ul class="tags">${order.map(a => `<li><a href="#ano-${a}">Tabelas de ${a}</a></li>`).join('')}</ul>
${order.map(a => tablesBlock(ctx.tables[a])).join('')}
</article>`;
  return {
    path: '/tabelas/',
    html: site.page({
      path: '/tabelas/',
      title: `Tabelas ${ctx.years.join(' e ')}: INSS, IRRF, salário mínimo, seguro-desemprego, MEI`,
      description: `Tabela do INSS, do Imposto de Renda na fonte, salário mínimo, seguro-desemprego, salário-família, FGTS, DAS do MEI e Simples Nacional de ${ctx.years.join(' e ')}, com a fonte oficial de cada número.`,
      breadcrumbs: [['/tabelas/', 'Tabelas']],
      body,
    }),
  };
}
