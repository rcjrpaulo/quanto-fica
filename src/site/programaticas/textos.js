// Explicação em frases da conta de INSS e de Imposto de Renda.
import { brl, num, pct } from '../../calc/util.js';

const junta = itens => itens.slice(0, -1).join('; ') + '; e ' + itens[itens.length - 1];

export function textoInss(inss, t, oQue = 'salário') {
  const f = inss.faixas;
  const partes = f.map((x, i) =>
    i === 0
      ? `os primeiros ${brl(x.fatia)} pagam ${pct(x.aliquota)} (${brl(x.valor)})`
      : `os ${brl(x.fatia)} seguintes pagam ${pct(x.aliquota)} (${brl(x.valor)})`
  );
  let s =
    f.length === 1
      ? `O ${oQue} inteiro cai na primeira faixa do INSS, de ${pct(f[0].aliquota)}: o desconto é de <strong>${brl(inss.valor)}</strong>.`
      : `O INSS é progressivo, cobrado por fatias: ${junta(partes)}. Somando, o desconto é de <strong>${brl(inss.valor)}</strong>, uma alíquota efetiva de ${pct(inss.aliquotaEfetiva, 2)} — e não os ${pct(f[f.length - 1].aliquota)} da última faixa aplicados sobre tudo.`;
  if (inss.acimaDoTeto)
    s += ` Como o valor passa do teto de ${brl(t.inss.teto)}, o que excede o teto não paga INSS: ${brl(inss.valor)} é o desconto máximo de ${t.ano}.`;
  return s;
}

export function textoIr(ir, t, oQue = 'salário') {
  const red = t.irrf.reducao;
  const isenta = t.irrf.faixas[0].ate;
  const caminho =
    ir.metodo === 'simplificado'
      ? `o desconto simplificado de ${brl(ir.descontoSimplificado)}, que aqui vale mais que as deduções legais (${brl(ir.deducoes.total)})`
      : `as deduções legais (${brl(ir.deducoes.total)} de INSS), que aqui valem mais que o desconto simplificado de ${brl(ir.descontoSimplificado)}`;
  if (ir.impostoAntesDaReducao === 0) {
    return `Não há Imposto de Renda na fonte. A empresa aplica ${caminho}, e a base de cálculo fica em ${brl(ir.base)}, dentro da faixa isenta da tabela mensal (até ${brl(isenta)}).`;
  }
  let s = `Para o Imposto de Renda, a empresa aplica ${caminho}. A base de cálculo fica em ${brl(ir.base)}, na faixa de ${pct(ir.aliquota)}: ${brl(ir.base)} × ${pct(ir.aliquota)} − ${brl(ir.deduzir)} = ${brl(ir.impostoAntesDaReducao)}.`;
  if (ir.reducao.tipo === 'total') {
    s += ` Só que, desde janeiro de 2026, a Lei 15.270/2025 zera o IR na fonte de quem tem rendimento tributável de até ${brl(red.limiteIsencao)} no mês. O imposto de ${brl(ir.impostoAntesDaReducao)} é totalmente abatido e o desconto final é <strong>${brl(0)}</strong>.`;
  } else if (ir.reducao.tipo === 'parcial' && ir.reducao.valor > 0) {
    s += ` Como o ${oQue} está entre ${brl(red.limiteIsencao)} e ${brl(red.limiteParcial)}, entra a redução parcial da Lei 15.270/2025: ${brl(red.constante)} − (${num(red.coeficiente, 6)} × ${brl(ir.rendimento)}) = ${brl(ir.reducao.teorica)}. O IR final é ${brl(ir.impostoAntesDaReducao)} − ${brl(ir.reducao.valor)} = <strong>${brl(ir.valor)}</strong>. Quanto mais perto de ${brl(red.limiteParcial)}, menor a redução.`;
  } else {
    s += ` Acima de ${brl(red.limiteParcial)} não existe a redução da Lei 15.270/2025, então vale o imposto cheio da tabela: <strong>${brl(ir.valor)}</strong>. Mesmo na faixa de ${pct(ir.aliquota)}, o IR leva ${pct(ir.aliquotaEfetiva, 2)} do bruto, porque a alíquota só incide sobre a base depois das deduções e a parcela a deduzir desconta as faixas mais baixas.`;
  }
  return s;
}
