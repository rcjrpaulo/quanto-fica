// Screens and blocks of INSS and income tax, with the calculation bracket by bracket.
import { brl, num, pct, plural } from '../../calc/util.js';
import { INSS_PLANS } from '../../calc/inss.js';
import { provisionalNotice, error, esc, bracketText, note, receipt, table, resultHeader } from './parts.js';

export function inssBlock(inss, t, subject = 'salário') {
  if (inss.base <= 0) return note('Sem base para INSS.');
  const rows = inss.brackets.map(f => [bracketText(f.from, f.upTo), pct(f.rate), brl(f.slice), brl(f.value)]);
  rows.push({
    className: 'total',
    cells: ['Total', pct(inss.effectiveRate, 2), brl(inss.taxBase), brl(inss.value)],
  });
  let h = table(['Faixa do ' + subject, 'Alíquota', 'Parte na faixa', 'INSS'], rows, { label: 'INSS por faixa' });
  if (inss.aboveCeiling)
    h += note(
      `O valor passa do teto do INSS de ${t.year} (${brl(t.inss.ceiling)}). O que excede o teto não paga contribuição, por isso o desconto máximo é ${brl(inss.value)}.`
    );
  else
    h += note(
      'Cada alíquota vale só para a parte do valor que cai na faixa dela. A soma é feita antes de arredondar, por isso o total pode diferir em 1 centavo da soma das linhas.'
    );
  return h;
}

/** The two income tax paths side by side (legal deductions and simplified deduction), with the chosen one marked. */
function irrfPaths(irrf, t, subject) {
  const d = irrf.deductions;
  const legalRows = [
    [`Rendimento tributável (${subject})`, brl(irrf.income), { type: 'plus' }],
    ['INSS', brl(d.inss), { type: 'minus' }],
  ];
  if (d.dependents > 0)
    legalRows.push([
      `${d.dependents} ${plural(d.dependents, 'dependente', 'dependentes')}`,
      brl(d.dependentsAmount),
      { type: 'minus', detail: `${brl(t.irrf.dependentDeduction)} cada` },
    ]);
  if (d.alimony > 0) legalRows.push(['Pensão alimentícia', brl(d.alimony), { type: 'minus' }]);
  if (d.others > 0) legalRows.push(['Outras deduções', brl(d.others), { type: 'minus' }]);
  legalRows.push(
    ['Base com deduções legais', brl(irrf.legal.base), { type: 'total' }],
    ['Imposto por esse caminho', brl(irrf.legal.value), { type: 'info' }]
  );
  const simplifiedRows = [
    [`Rendimento tributável (${subject})`, brl(irrf.income), { type: 'plus' }],
    ['Desconto simplificado', brl(irrf.simplifiedDeduction), { type: 'minus', detail: 'fixo, no lugar das deduções' }],
    ['Base com desconto simplificado', brl(irrf.simplified.base), { type: 'total' }],
    ['Imposto por esse caminho', brl(irrf.simplified.value), { type: 'info' }],
  ];
  let h = `<div class="side-by-side"><div class="${irrf.method === 'legal' ? 'chosen' : ''}">${receipt('Caminho A: deduções legais' + (irrf.method === 'legal' ? ' ✓' : ''), legalRows)}</div><div class="${irrf.method === 'simplified' ? 'chosen' : ''}">${receipt('Caminho B: desconto simplificado' + (irrf.method === 'simplified' ? ' ✓' : ''), simplifiedRows)}</div></div>`;
  if (irrf.legal.value === irrf.simplified.value) h += note('Os dois caminhos dão o mesmo imposto.');
  else
    h += note(
      `A fonte pagadora usa o caminho que dá <strong>menos imposto</strong>: aqui, ${irrf.method === 'legal' ? 'as deduções legais' : 'o desconto simplificado'}.`
    );

  return h;
}

/** Reduction of Law 15.270/2025: full up to the exemption limit, partial up to the second limit. */
function irrfReductionNote(irrf, r) {
  let h = '';
  if (!r || irrf.taxBeforeReduction <= 0) return h;
  if (irrf.reduction.type === 'total') {
    h += note(
      `<strong>Redução da Lei 15.270/2025:</strong> como o rendimento do mês (${brl(irrf.income)}) não passa de ${brl(r.exemptionLimit)}, o imposto de ${brl(irrf.taxBeforeReduction)} é reduzido em ${brl(irrf.reduction.value)} e fica <strong>zerado</strong>.`,
      'highlight'
    );
  } else if (irrf.reduction.type === 'partial') {
    h += `<p class="formula"><span>Redução: ${brl(r.constant)} − (${num(r.coefficient, 6)} × ${brl(irrf.income)})</span> <b>= ${brl(irrf.reduction.theoretical)}</b></p>`;
    h += note(
      `<strong>Redução parcial da Lei 15.270/2025:</strong> rendimento entre ${brl(r.exemptionLimit)} e ${brl(r.partialLimit)} tem um abatimento que vai diminuindo até zerar. Imposto final: ${brl(irrf.taxBeforeReduction)} − ${brl(irrf.reduction.value)} = <strong>${brl(irrf.value)}</strong>.`,
      'highlight'
    );
  } else if (irrf.income <= r.partialLimit) {
    h += note('Neste cálculo a redução da Lei 15.270/2025 não foi aplicada.');
  } else {
    h += note(
      `Rendimento acima de ${brl(r.partialLimit)} não tem a redução da Lei 15.270/2025: vale o imposto cheio da tabela.`
    );
  }
  return h;
}

export function irrfBlock(irrf, t, o = {}) {
  if (irrf.income <= 0) return note('Sem base para Imposto de Renda.');
  let h = irrfPaths(irrf, t, o.subject || 'salário');
  if (irrf.taxBeforeReduction > 0 || irrf.base > t.irrf.brackets[0].upTo) {
    h += `<p class="formula"><span>${brl(irrf.base)} × ${pct(irrf.rate)} − ${brl(irrf.deduction)}</span> <b>= ${brl(irrf.taxBeforeReduction)}</b></p>`;
    h += note(
      `A base de ${brl(irrf.base)} cai na ${irrf.bracket}ª faixa da tabela mensal: alíquota de ${pct(irrf.rate)} e parcela a deduzir de ${brl(irrf.deduction)}.`
    );
  } else {
    h += note(
      `A base de ${brl(irrf.base)} fica dentro da faixa isenta da tabela mensal (até ${brl(t.irrf.brackets[0].upTo)}): imposto zero já pela tabela.`
    );
  }
  return h + irrfReductionNote(irrf, t.irrf.reduction);
}

export function renderInss(r, t) {
  let h = provisionalNotice(t, ['inss']);
  if (r.plan === 'employee') {
    const i = r.result;
    if (i.base <= 0) return error('Informe o salário bruto.');
    h += resultHeader(
      `Desconto do INSS em ${t.year}`,
      brl(i.value),
      `${pct(i.effectiveRate, 2)} de ${brl(i.base)} (alíquota efetiva)`
    );
    h += inssBlock(i, t);
    return h;
  }
  const c = r.result;
  h += resultHeader(
    `Contribuição ao INSS em ${t.year}`,
    brl(c.value),
    `${pct(c.rate)} sobre ${brl(c.taxBase)}${c.code ? ` · código de pagamento ${c.code}` : ''}`
  );
  h += receipt(esc(INSS_PLANS[c.plan]), [
    ['Valor informado', brl(c.base), { type: 'info' }],
    [
      'Base de cálculo',
      brl(c.taxBase),
      {
        type: 'info',
        detail:
          c.remark === 'over-minimum'
            ? 'sempre o salário mínimo neste plano'
            : c.remark === 'below-minimum'
              ? 'não pode ser menor que o salário mínimo'
              : c.remark === 'above-ceiling'
                ? 'limitada ao teto do INSS'
                : '',
      },
    ],
    ['Alíquota', pct(c.rate), { type: 'info' }],
    ['Contribuição do mês', brl(c.value), { type: 'total' }],
  ]);
  const ci = t.inss.individualContributor;
  h += table(
    ['Plano', 'Alíquota', 'Sobre', 'Valor em ' + t.year],
    [
      [
        'Normal (individual ou facultativo)',
        pct(ci.standardRate),
        `de ${brl(t.minimumWage.monthly)} a ${brl(t.inss.ceiling)}`,
        `${brl(t.minimumWage.monthly * ci.standardRate)} a ${brl(t.inss.ceiling * ci.standardRate)}`,
      ],
      ['Simplificado', pct(ci.simplifiedRate), 'salário mínimo', brl(t.minimumWage.monthly * ci.simplifiedRate)],
      [
        'Facultativo de baixa renda e MEI',
        pct(ci.lowIncomeRate),
        'salário mínimo',
        brl(t.minimumWage.monthly * ci.lowIncomeRate),
      ],
    ],
    { caption: 'Planos para quem paga por conta própria', label: 'Planos de contribuição' }
  );
  h += note(
    'Os planos simplificado e de baixa renda dão direito a aposentadoria por idade no valor de um salário mínimo, mas não contam para aposentadoria por tempo de contribuição, a menos que você complemente a diferença depois.'
  );
  return h;
}

export function renderIrrf(r, t) {
  if (r.income <= 0) return error('Informe o rendimento bruto do mês.');
  let h = provisionalNotice(t, ['irrf']);
  h += resultHeader(
    `Imposto de Renda na fonte em ${t.year}`,
    brl(r.value),
    r.value > 0
      ? `${pct(r.effectiveRate, 2)} de ${brl(r.income)} (alíquota efetiva)`
      : `isento com rendimento de ${brl(r.income)}`
  );
  h += irrfBlock(r, t, { subject: 'rendimento' });
  h += table(
    ['Base de cálculo mensal', 'Alíquota', 'Parcela a deduzir'],
    t.irrf.brackets.map((f, i, a) => ({
      className: i + 1 === r.bracket ? 'total' : '',
      cells: [
        bracketText(i === 0 ? 0 : a[i - 1].upTo, f.upTo),
        f.rate ? pct(f.rate) : 'isento',
        f.deduction ? brl(f.deduction) : '—',
      ],
    })),
    { caption: `Tabela progressiva mensal de ${t.year}`, label: 'Tabela progressiva mensal' }
  );
  return h;
}
