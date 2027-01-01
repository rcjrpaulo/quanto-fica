// "Termination for someone who earns R$ X with N years" and the page with all the examples.
import { brl, shortBrl, pct, plural } from '../../calc/util.js';
import { formatDate } from '../../calc/dates.js';
import { termination, TERMINATION_TYPES } from '../../calc/termination.js';
import { unemploymentInsurance } from '../../calc/unemployment.js';
import { renderTermination, table } from '../../ui/render.js';
import { TERMINATION_GRID, pageFrame, label } from './common.js';

function terminationScenario(e, years, t, type, notice) {
  return termination(
    {
      salary: e.value,
      hireDate: `${t.year - years}-07-01`,
      exitDate: `${t.year}-06-30`,
      type,
      notice,
      accruedVacationRegular: 1,
    },
    t
  );
}

const terminationSlug = (e, years) =>
  `${e.minimum ? 'salario-minimo' : e.value + '-reais'}-${years}-${years === 1 ? 'ano' : 'anos'}`;

function rowsByService(site, e, years, t) {
  return TERMINATION_GRID.years.map(a => {
    const x = terminationScenario(e, a, t, 'without-cause', 'paid');
    const name = `${a} ${plural(a, 'ano', 'anos')}`;
    return {
      className: a === years ? 'total' : '',
      cells: [
        a === years ? name : `<a href="${site.url('/rescisao/' + terminationSlug(e, a) + '/')}">${name}</a>`,
        `${x.noticePeriod.days} dias`,
        brl(x.net),
        brl(x.fgts.totalWithdrawal),
        brl(x.grandTotal),
      ],
    };
  });
}

function rowsBySalary(site, e, years, list, t) {
  return list.map(x => {
    const y = terminationScenario(x, years, t, 'without-cause', 'paid');
    return {
      className: x === e ? 'total' : '',
      cells: [
        x === e
          ? brl(x.value)
          : `<a href="${site.url('/rescisao/' + terminationSlug(x, years) + '/')}">${brl(x.value)}</a>`,
        brl(y.net),
        brl(y.fgts.totalWithdrawal),
        brl(y.grandTotal),
      ],
    };
  });
}

function terminationQuestions(e, t, { r, resignation, sd, service }) {
  const v = label(e);
  return [
    {
      question: `Quanto recebe na rescisão quem ganha ${v} e tem ${service} de casa?`,
      answer: `Na demissão sem justa causa, com aviso prévio indenizado e um período de férias vencido, a rescisão líquida fica em ${brl(r.net)}. Somando o FGTS estimado e a multa de 40% (${brl(r.fgts.totalWithdrawal)}), o total chega a ${brl(r.grandTotal)}.`,
    },
    {
      question: `De quantos dias é o aviso prévio com ${service} de empresa?`,
      answer: `${r.noticePeriod.days} dias: 30 dias mais 3 por ano completo de trabalho, até o limite de 90 dias (Lei 12.506/2011). Indenizado, vale ${brl((e.value / 30) * r.noticePeriod.days)} para um salário de ${brl(e.value)}.`,
    },
    {
      question: `E se eu pedir demissão?`,
      answer: `Você recebe saldo de salário, 13º proporcional e férias vencidas e proporcionais com 1/3: ${brl(resignation.net)} líquidos neste cenário, cumprindo o aviso. Não há multa de 40%, o FGTS fica retido e não há seguro-desemprego.`,
    },
    {
      question: `Tenho direito a seguro-desemprego?`,
      answer: sd.eligible
        ? `Na demissão sem justa causa, sim. Com ${service} de carteira e média salarial de ${brl(e.value)}, a primeira solicitação dá ${sd.installments} parcelas de ${brl(sd.value)}${t.unemploymentInsurance.provisional ? ' (tabela provisória)' : ''}.`
        : `Na primeira solicitação é preciso ter pelo menos ${sd.waitingMonths} meses trabalhados nos últimos 18.`,
    },
  ];
}

function terminationBody(site, e, t, { r, sd, service, comparisonRows, byService, bySalary }) {
  return `<section class="prose"><h2>O cenário desta conta</h2>
<ul><li>Salário bruto de ${brl(e.value)}, sem dependentes.</li>
<li>Admissão em ${formatDate(r.dates.hireDate)} e saída em ${formatDate(r.dates.exitDate)}: exatamente ${service} de casa.</li>
<li>Demissão sem justa causa, com aviso prévio indenizado de ${r.noticePeriod.days} dias.</li>
<li>O último período de férias (que acabou de vencer) ainda não foi tirado; os anteriores, sim.</li>
<li>Saldo do FGTS estimado: ${pct(t.fgts.rate)} do salário atual por mês trabalhado, mais o 13º de cada ano, sem juros nem correção.</li></ul>
<p>Seu caso quase certamente tem datas diferentes. Use a <a href="${site.url('/rescisao/')}?salario=${e.value}&amp;ano=${t.year}">calculadora de rescisão</a> para informar as suas.</p></section>
<section class="result" aria-label="Conta completa">${renderTermination(r, t)}</section>
<section class="section prose"><h2>O que entra na conta</h2>
<p>O <strong>saldo de salário</strong> paga os dias trabalhados no mês da saída (aqui, o mês de junho inteiro). O <strong>aviso prévio indenizado</strong> de ${r.noticePeriod.days} dias vale ${brl((e.value / 30) * r.noticePeriod.days)} e ainda empurra o fim do contrato para ${formatDate(r.dates.projected)}; por isso aparecem ${r.twelfths.thirteenthOnNotice}/12 de 13º e ${r.twelfths.vacationOnNotice}/12 de férias "sobre o aviso".</p>
<p>O <strong>13º proporcional</strong> conta os meses do ano até a saída (${r.twelfths.thirteenth}/12). As <strong>férias vencidas</strong> valem um salário mais um terço. INSS e Imposto de Renda incidem só sobre o saldo de salário e o 13º; aviso indenizado e férias indenizadas são pagos sem desconto.</p>
<p>O <strong>FGTS</strong> não vem no termo de rescisão: a empresa deposita a multa de ${pct(t.fgts.noCausePenalty)} na sua conta vinculada e a Caixa libera o saque.</p></section>
<section class="section prose"><h2>Comparação: e se o desligamento fosse de outro tipo?</h2>
${table(['Tipo', 'Verbas', 'Descontos', 'Líquido', 'FGTS que saca', 'Total'], comparisonRows, { label: 'Comparação por tipo de desligamento' })}
<p>Mesmo salário e mesmas datas. No acordo do art. 484-A o aviso indenizado cai pela metade, a multa é de ${pct(t.fgts.agreementPenalty)} e o saque é de ${pct(t.fgts.agreementWithdrawal)} do saldo. No pedido de demissão consideramos o aviso cumprido. Na justa causa sobram o saldo de salário e as férias vencidas.</p></section>
<section class="section prose"><h2>Seguro-desemprego</h2>
<p>${sd.eligible ? `Dispensado sem justa causa, com ${service} de carteira e salário de ${brl(e.value)}, você teria direito, na primeira solicitação, a <strong>${sd.installments} parcelas de ${brl(sd.value)}</strong> (total de ${brl(sd.total)})${t.unemploymentInsurance.provisional ? ', pela tabela provisória' : ''}.` : 'Com esse tempo de trabalho não há direito na primeira solicitação.'} Confira na <a href="${site.url('/seguro-desemprego/')}">calculadora de seguro-desemprego</a>.</p></section>
<section class="section prose"><h2>Mesmo salário, outro tempo de casa</h2>
${table(['Tempo de casa', 'Aviso prévio', 'Rescisão líquida', 'FGTS + multa', 'Total'], byService, { label: 'Rescisão por tempo de casa' })}</section>
<section class="section prose"><h2>${service} de casa, outros salários</h2>
${table(['Salário', 'Rescisão líquida', 'FGTS + multa', 'Total'], bySalary, { label: 'Rescisão por salário' })}
<p><a href="${site.url('/rescisao/exemplos/')}">Ver todos os exemplos de rescisão</a></p></section>`;
}

export function terminationPage(site, e, years, list, t) {
  const path = `/rescisao/${terminationSlug(e, years)}/`;
  const r = terminationScenario(e, years, t, 'without-cause', 'paid');
  const resignation = terminationScenario(e, years, t, 'resignation', 'worked');
  const mutualAgreement = terminationScenario(e, years, t, 'agreement', 'paid');
  const withCause = terminationScenario(e, years, t, 'with-cause', 'none');
  const sd = unemploymentInsurance(
    { salaries: [e.value, e.value, e.value], months: Math.min(36, years * 12), claimNumber: 1 },
    t
  );
  const service = `${years} ${plural(years, 'ano', 'anos')}`;
  const comparisonRows = [r, mutualAgreement, resignation, withCause].map(x => ({
    className: x === r ? 'total' : '',
    cells: [
      TERMINATION_TYPES[x.type],
      brl(x.totalEarnings),
      brl(x.totalDeductions),
      brl(x.net),
      x.fgts.totalWithdrawal > 0 ? brl(x.fgts.totalWithdrawal) : '—',
      brl(x.grandTotal),
    ],
  }));
  const body = terminationBody(site, e, t, {
    r,
    sd,
    service,
    comparisonRows,
    byService: rowsByService(site, e, years, t),
    bySalary: rowsBySalary(site, e, years, list, t),
  });
  return pageFrame(site, {
    t,
    path,
    badge: `Exemplo com a tabela de ${t.year}`,
    h1: e.minimum
      ? `Rescisão de quem ganha um salário mínimo com ${service} de casa`
      : `Rescisão de quem ganha ${shortBrl(e.value)} com ${service} de casa`,
    lead: `Demitido sem justa causa em ${t.year}, com salário de <strong>${brl(e.value)}</strong> e ${service} de empresa, o trabalhador recebe cerca de <strong>${brl(r.net)}</strong> de rescisão líquida, mais <strong>${brl(r.fgts.totalWithdrawal)}</strong> de FGTS com a multa de 40%.`,
    title: `Rescisão de quem ganha ${e.minimum ? 'salário mínimo' : shortBrl(e.value)} com ${service} de casa (${t.year})`,
    description: `Exemplo de rescisão em ${t.year} para salário de ${brl(e.value)} e ${service} de casa: ${brl(r.net)} líquidos sem justa causa, aviso de ${r.noticePeriod.days} dias, FGTS, multa de 40% e comparação com pedido de demissão e acordo.`,
    breadcrumbs: [
      ['/rescisao/', 'Rescisão'],
      ['/rescisao/exemplos/', 'Exemplos'],
      [path, `${e.minimum ? 'Mínimo' : shortBrl(e.value)}, ${service}`],
    ],
    body,
    faq: terminationQuestions(e, t, { r, resignation, sd, service }),
    related: ['rescisao', 'seguro-desemprego', 'fgts', 'ferias'],
    sources: ['minimumWage', 'inss', 'irrf', 'fgts', 'noticePeriod', 'unemploymentInsurance'],
  });
}

export function terminationExamplesPage(site, list, t) {
  const rows = list.map(e => [
    e.minimum ? brl(e.value) + ' (mínimo)' : brl(e.value),
    ...TERMINATION_GRID.years.map(
      a =>
        `<a href="${site.url('/rescisao/' + terminationSlug(e, a) + '/')}">${brl(terminationScenario(e, a, t, 'without-cause', 'paid').grandTotal)}</a>`
    ),
  ]);
  return pageFrame(site, {
    t,
    path: '/rescisao/exemplos/',
    badge: `Exemplos com a tabela de ${t.year}`,
    h1: `Exemplos de rescisão por salário e tempo de casa (${t.year})`,
    lead: `Quanto recebe quem é demitido sem justa causa, para ${list.length} salários e ${TERMINATION_GRID.years.length} tempos de empresa. O valor de cada célula soma a rescisão líquida, o FGTS estimado e a multa de 40%.`,
    title: `Exemplos de rescisão por salário e tempo de casa em ${t.year}`,
    description: `Tabela com ${list.length * TERMINATION_GRID.years.length} exemplos de rescisão sem justa causa em ${t.year}: salários do mínimo a ${shortBrl(list[list.length - 1].value)}, de 1 a 10 anos de casa, com link para a conta completa de cada um.`,
    breadcrumbs: [
      ['/rescisao/', 'Rescisão'],
      ['/rescisao/exemplos/', 'Exemplos'],
    ],
    body: `<section class="prose wide"><p>Todos os exemplos usam o mesmo cenário: demissão sem justa causa em 30 de junho de ${t.year}, aviso prévio indenizado, um período de férias vencido e ainda não tirado, sem dependentes, e FGTS estimado em ${pct(t.fgts.rate)} do salário atual por mês trabalhado. Clique no valor para ver a conta aberta, a comparação com pedido de demissão, acordo e justa causa, e o seguro-desemprego.</p>
${table(['Salário', ...TERMINATION_GRID.years.map(a => `${a} ${plural(a, 'ano', 'anos')}`)], rows, { label: 'Exemplos de rescisão', caption: 'Rescisão líquida + FGTS com multa de 40%' })}
<p>O tempo de casa pesa de três formas: aumenta o aviso prévio (3 dias por ano), aumenta o saldo do FGTS e, com ele, a multa. Para datas e situações diferentes, use a <a href="${site.url('/rescisao/')}">calculadora de rescisão</a>.</p></section>`,
    related: ['rescisao', 'seguro-desemprego', 'fgts'],
    sources: ['minimumWage', 'inss', 'irrf', 'fgts', 'noticePeriod'],
  });
}
