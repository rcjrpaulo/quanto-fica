// Result screens for leaving a job: termination, FGTS and unemployment insurance.
import { brl, num, pct, plural } from '../../calc/util.js';
import { formatDate } from '../../calc/dates.js';
import { NOTICE_TYPES, TERMINATION_TYPES } from '../../calc/termination.js';
import { inssBlock, irrfBlock } from './taxes.js';
import { provisionalNotice, error, esc, note, step, receipt, table, resultHeader } from './parts.js';

function noticePeriodNote(r, t) {
  if (r.noticePeriod.days <= 0) return '';
  let txt = `Aviso prévio de <strong>${r.noticePeriod.days} dias</strong>`;
  if (r.type !== 'resignation')
    txt += ` (${t.noticePeriod.baseDays} + ${t.noticePeriod.daysPerYear} por ano completo: ${r.service.years} ${plural(r.service.years, 'ano', 'anos')})`;
  txt += ` — ${esc(NOTICE_TYPES[r.notice].toLowerCase())}.`;
  if (r.noticePeriod.projectedDays > 0)
    txt += ` O contrato é projetado até <strong>${formatDate(r.dates.projected)}</strong>, e esse tempo conta para 13º e férias.`;
  return note(txt);
}

function fgtsStep(f, t) {
  const fgtsRows = [
    [
      f.estimated ? 'Saldo estimado antes da rescisão' : 'Saldo informado antes da rescisão',
      brl(f.previousBalance),
      {
        type: 'plus',
        detail: f.estimated
          ? `${pct(t.fgts.rate)} do salário atual por mês anterior ao da saída, com 13º, sem juros`
          : '',
      },
    ],
    [
      'Depósito sobre as verbas da rescisão',
      brl(f.terminationDeposit),
      { type: 'plus', detail: `${pct(t.fgts.rate)} de ${brl(f.terminationBase)}` },
    ],
    ['Saldo para fins de multa', brl(f.penaltyBase), { type: 'total' }],
  ];
  if (f.penaltyRate > 0) fgtsRows.push([`Multa de ${pct(f.penaltyRate)}`, brl(f.penalty), { type: 'plus' }]);
  fgtsRows.push([
    f.withdrawalRate > 0
      ? `Você pode sacar (${pct(f.withdrawalRate)} do saldo${f.penalty ? ' + multa' : ''})`
      : 'Saque do FGTS',
    f.withdrawalRate > 0 ? brl(f.totalWithdrawal) : 'não liberado',
    { type: 'total' },
  ]);
  let fgtsBody = receipt('FGTS (depositado na Caixa, fora do termo de rescisão)', fgtsRows);
  if (f.estimated)
    fgtsBody += note(
      'Você não informou o saldo do FGTS, então estimamos. Para a conta certa, veja o saldo no aplicativo FGTS e informe no campo "Saldo do FGTS".'
    );
  if (f.withdrawalRate > 0)
    fgtsBody += note('Quem optou pelo saque-aniversário não saca o saldo na demissão: recebe só a multa.');
  if (f.withdrawalRate === 0)
    fgtsBody += note(
      'Neste tipo de desligamento o saldo fica na conta e não há multa. O dinheiro continua seu e pode ser sacado em outras situações previstas em lei (casa própria, aposentadoria, 3 anos sem carteira assinada etc.).'
    );
  return step('FGTS e multa', f.withdrawalRate > 0 ? brl(f.totalWithdrawal) : '', fgtsBody);
}

/** INSS and income tax of the final salary and of the 13th, each with its own calculation (closed by default). */
function terminationTaxSteps(r, t) {
  let h = step(
    'INSS sobre o saldo de salário',
    brl(r.finalSalaryInss.value),
    inssBlock(r.finalSalaryInss, t, 'saldo'),
    false
  );
  if (r.thirteenthInss.base > 0)
    h += step('INSS sobre o 13º', brl(r.thirteenthInss.value), inssBlock(r.thirteenthInss, t, '13º'), false);
  h += step(
    'Imposto de Renda sobre o saldo de salário',
    brl(r.finalSalaryIrrf.value),
    irrfBlock(r.finalSalaryIrrf, t, { subject: 'saldo de salário' }),
    false
  );
  if (r.thirteenthIrrf.income > 0)
    h += step(
      'Imposto de Renda sobre o 13º',
      brl(r.thirteenthIrrf.value),
      irrfBlock(r.thirteenthIrrf, t, { subject: '13º' }),
      false
    );
  return h;
}

export function renderTermination(r, t) {
  if (r.error) return error(r.error);
  let h = provisionalNotice(t, ['inss', 'irrf']);
  const service = `${r.service.years} ${plural(r.service.years, 'ano', 'anos')} e ${r.service.months % 12} ${plural(r.service.months % 12, 'mês', 'meses')} de casa`;
  h += resultHeader(
    `Rescisão líquida · ${TERMINATION_TYPES[r.type]}`,
    brl(r.net),
    `${service} · de ${formatDate(r.dates.hireDate)} a ${formatDate(r.dates.exitDate)}`
  );
  const earnings = r.earnings.map(v => [v.label, brl(v.value), { type: 'plus', detail: v.detail }]);
  const deductions = r.deductions.map(v => [v.label, brl(v.value), { type: 'minus', detail: v.detail }]);
  h += receipt('Verbas rescisórias (o que a empresa paga)', [
    ...earnings,
    ['Total bruto', brl(r.totalEarnings), { type: 'total' }],
  ]);
  h += receipt('Descontos', [
    ...(deductions.length ? deductions : [['Sem descontos', brl(0), { type: 'info' }]]),
    ['Total de descontos', brl(r.totalDeductions), { type: 'total' }],
  ]);
  h += receipt('', [['Líquido da rescisão', brl(r.net), { type: 'total' }]]);
  h += noticePeriodNote(r, t);
  h += fgtsStep(r.fgts, t);

  if (r.grandTotal !== r.net)
    h += receipt('', [['Rescisão líquida + FGTS que você pode sacar', brl(r.grandTotal), { type: 'total' }]]);
  h += terminationTaxSteps(r, t);
  h += note(
    'Aviso prévio indenizado e férias indenizadas (vencidas, proporcionais e o 1/3) não têm desconto de INSS nem de IR. O aviso indenizado entra na base do FGTS.'
  );
  h += note(
    r.unemploymentInsurance
      ? 'Este tipo de desligamento <strong>dá direito ao seguro-desemprego</strong>, se você cumprir o tempo mínimo de trabalho.'
      : 'Este tipo de desligamento <strong>não dá direito ao seguro-desemprego</strong>.'
  );
  for (const a of r.alerts) h += `<div class="notice" role="note">${esc(a)}</div>`;
  return h;
}

export function renderFgts(r, t) {
  if (r.salary <= 0 && r.initialBalance <= 0) return error('Informe o salário bruto.');
  let h = resultHeader(
    'Saldo estimado do FGTS',
    brl(r.balance),
    `depósito mensal de ${brl(r.monthlyDeposit)} (${pct(r.rate)} do salário)`
  );
  h += receipt(`Em ${r.months} ${plural(r.months, 'mês', 'meses')}`, [
    r.initialBalance > 0 && ['Saldo que você já tinha', brl(r.initialBalance), { type: 'plus' }],
    [
      'Depósitos da empresa',
      brl(r.deposited),
      {
        type: 'plus',
        detail: r.annualExtra > 0 ? `inclui ${brl(r.annualExtra)} por ano sobre 13º e 1/3 de férias` : '',
      },
    ],
    ['Rendimento estimado', brl(r.income), { type: 'plus', detail: `${pct(r.annualRate, 2)} ao ano` }],
    ['Saldo estimado', brl(r.balance), { type: 'total' }],
  ]);
  h += receipt('Se você sair da empresa com esse saldo', [
    [`Multa de ${pct(t.fgts.noCausePenalty)} (demissão sem justa causa)`, brl(r.penalty40), { type: 'info' }],
    [
      `Multa de ${pct(t.fgts.agreementPenalty)} (acordo do art. 484-A)`,
      brl(r.penalty20),
      { type: 'info', detail: `e saque de ${pct(t.fgts.agreementWithdrawal)} do saldo: ${brl(r.agreementWithdrawal)}` },
    ],
    [
      'Saque-aniversário (uma vez por ano)',
      brl(r.birthdayWithdrawal.value),
      { type: 'info', detail: `${pct(r.birthdayWithdrawal.rate)} do saldo + ${brl(r.birthdayWithdrawal.additional)}` },
    ],
  ]);
  if (r.years.length > 1)
    h += step(
      'Evolução ano a ano',
      '',
      table(
        ['Ano', 'Depositado', 'Rendimento', 'Saldo'],
        r.years.map(a => [`${a.year}º`, brl(a.deposited), brl(a.income), brl(a.balance)]),
        { label: 'Evolução do FGTS' }
      ),
      false
    );
  h += note(
    'Estimativa com o salário fixo. O saldo real depende do salário de cada mês, da TR e da distribuição anual de lucros do fundo. O valor exato está no aplicativo FGTS, da Caixa.'
  );
  return h;
}

export function renderUnemploymentInsurance(r, t) {
  if (r.average <= 0) return error('Informe pelo menos um dos últimos salários.');
  let h = provisionalNotice(t, ['unemploymentInsurance']);
  const sd = t.unemploymentInsurance;
  if (!r.eligible) {
    h += resultHeader(
      'Seguro-desemprego',
      'Sem direito por tempo de trabalho',
      `é preciso ter pelo menos ${r.waitingMonths} meses trabalhados na ${r.claimNumber === 3 ? '3ª solicitação ou seguintes' : r.claimNumber + 'ª solicitação'}; você informou ${r.months}`
    );
  } else {
    h += resultHeader(
      `Seguro-desemprego em ${t.year}`,
      `${r.installments} parcelas de ${brl(r.value)}`,
      `total de ${brl(r.total)}`
    );
  }
  const p = r.installment;
  const [f1, f2] = sd.brackets;
  let calculation;
  if (p.floored)
    calculation = `A conta pela tabela daria menos que o salário mínimo, então vale o piso de ${brl(sd.minimum)}.`;
  else if (p.bracket === 1)
    calculation = `Média de até ${brl(f1.upTo)}: ${brl(r.average)} × ${num(f1.factor, 1)} = ${brl(p.calculated)}.`;
  else if (p.bracket === 2)
    calculation = `Média entre ${brl(f1.upTo + 0.01)} e ${brl(f2.upTo)}: (${brl(r.average)} − ${brl(f1.upTo)}) × ${num(f2.factor, 1)} + ${brl(f2.add)} = ${brl(p.calculated)}.`;
  else calculation = `Média acima de ${brl(f2.upTo)}: parcela fixa no teto de ${brl(sd.maximum)}.`;
  h += receipt('Conta da parcela', [
    [
      'Média dos salários informados',
      brl(r.average),
      { type: 'info', detail: `${r.salaries.length} ${plural(r.salaries.length, 'salário', 'salários')}` },
    ],
    ['Valor pela tabela', brl(p.calculated), { type: 'info' }],
    [
      'Valor pago por parcela',
      brl(p.value),
      {
        type: 'total',
        detail: sd.roundUp && p.value !== p.calculated ? 'centavos arredondados para cima' : '',
      },
    ],
  ]);
  h += note(calculation);
  h += table(
    ['Solicitação', 'Meses trabalhados', 'Parcelas'],
    Object.entries(sd.installments).flatMap(([s, rules]) =>
      rules.map((x, i) => ({
        className:
          Number(s) === r.claimNumber &&
          r.months >= x.minMonths &&
          (i === rules.length - 1 || r.months < rules[i + 1].minMonths)
            ? 'total'
            : '',
        cells: [
          s === '3' ? '3ª em diante' : s + 'ª',
          i === rules.length - 1 ? `${x.minMonths} ou mais` : `${x.minMonths} a ${rules[i + 1].minMonths - 1}`,
          String(x.installments),
        ],
      }))
    ),
    { caption: 'Número de parcelas (Lei 7.998/1990)', label: 'Número de parcelas' }
  );
  h += note(
    'Tem direito quem foi dispensado sem justa causa, não tem outra renda própria e não recebe benefício do INSS (exceto pensão por morte e auxílio-acidente). O pedido pode ser feito do 7º ao 120º dia depois da demissão, pelo aplicativo Carteira de Trabalho Digital ou pelo gov.br.'
  );
  return h;
}
