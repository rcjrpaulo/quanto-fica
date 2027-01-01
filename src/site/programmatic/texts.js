// Explanation in sentences of the INSS and income tax calculation.
import { brl, num, pct } from '../../calc/util.js';

const join = items => items.slice(0, -1).join('; ') + '; e ' + items[items.length - 1];

export function inssText(inss, t, subject = 'salário') {
  const f = inss.brackets;
  const parts = f.map((x, i) =>
    i === 0
      ? `os primeiros ${brl(x.slice)} pagam ${pct(x.rate)} (${brl(x.value)})`
      : `os ${brl(x.slice)} seguintes pagam ${pct(x.rate)} (${brl(x.value)})`
  );
  let s =
    f.length === 1
      ? `O ${subject} inteiro cai na primeira faixa do INSS, de ${pct(f[0].rate)}: o desconto é de <strong>${brl(inss.value)}</strong>.`
      : `O INSS é progressivo, cobrado por fatias: ${join(parts)}. Somando, o desconto é de <strong>${brl(inss.value)}</strong>, uma alíquota efetiva de ${pct(inss.effectiveRate, 2)} — e não os ${pct(f[f.length - 1].rate)} da última faixa aplicados sobre tudo.`;
  if (inss.aboveCeiling)
    s += ` Como o valor passa do teto de ${brl(t.inss.ceiling)}, o que excede o teto não paga INSS: ${brl(inss.value)} é o desconto máximo de ${t.year}.`;
  return s;
}

export function irrfText(irrf, t, subject = 'salário') {
  const red = t.irrf.reduction;
  const exemptLimit = t.irrf.brackets[0].upTo;
  const path =
    irrf.method === 'simplified'
      ? `o desconto simplificado de ${brl(irrf.simplifiedDeduction)}, que aqui vale mais que as deduções legais (${brl(irrf.deductions.total)})`
      : `as deduções legais (${brl(irrf.deductions.total)} de INSS), que aqui valem mais que o desconto simplificado de ${brl(irrf.simplifiedDeduction)}`;
  if (irrf.taxBeforeReduction === 0) {
    return `Não há Imposto de Renda na fonte. A empresa aplica ${path}, e a base de cálculo fica em ${brl(irrf.base)}, dentro da faixa isenta da tabela mensal (até ${brl(exemptLimit)}).`;
  }
  let s = `Para o Imposto de Renda, a empresa aplica ${path}. A base de cálculo fica em ${brl(irrf.base)}, na faixa de ${pct(irrf.rate)}: ${brl(irrf.base)} × ${pct(irrf.rate)} − ${brl(irrf.deduction)} = ${brl(irrf.taxBeforeReduction)}.`;
  if (irrf.reduction.type === 'total') {
    s += ` Só que, desde janeiro de 2026, a Lei 15.270/2025 zera o IR na fonte de quem tem rendimento tributável de até ${brl(red.exemptionLimit)} no mês. O imposto de ${brl(irrf.taxBeforeReduction)} é totalmente abatido e o desconto final é <strong>${brl(0)}</strong>.`;
  } else if (irrf.reduction.type === 'partial' && irrf.reduction.value > 0) {
    s += ` Como o ${subject} está entre ${brl(red.exemptionLimit)} e ${brl(red.partialLimit)}, entra a redução parcial da Lei 15.270/2025: ${brl(red.constant)} − (${num(red.coefficient, 6)} × ${brl(irrf.income)}) = ${brl(irrf.reduction.theoretical)}. O IR final é ${brl(irrf.taxBeforeReduction)} − ${brl(irrf.reduction.value)} = <strong>${brl(irrf.value)}</strong>. Quanto mais perto de ${brl(red.partialLimit)}, menor a redução.`;
  } else {
    s += ` Acima de ${brl(red.partialLimit)} não existe a redução da Lei 15.270/2025, então vale o imposto cheio da tabela: <strong>${brl(irrf.value)}</strong>. Mesmo na faixa de ${pct(irrf.rate)}, o IR leva ${pct(irrf.effectiveRate, 2)} do bruto, porque a alíquota só incide sobre a base depois das deduções e a parcela a deduzir desconta as faixas mais baixas.`;
  }
  return s;
}
