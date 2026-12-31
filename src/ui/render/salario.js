// Telas de resultado do salário: líquido, bruto a partir do líquido, 13º, férias e reajuste.
import { brl, pct } from '../../calc/util.js';
import { blocoInss, blocoIrrf } from './impostos.js';
import { avisoProvisorio, barra, erro, nota, passo, recibo, topo } from './pecas.js';

function reciboSalario(r) {
  return recibo('Resumo do mês', [
    ['Salário bruto', brl(r.bruto), { tipo: 'mais' }],
    ['INSS', brl(r.inss.valor), { tipo: 'menos', detalhe: pct(r.inss.aliquotaEfetiva, 2) + ' efetivo' }],
    [
      'Imposto de Renda (IRRF)',
      brl(r.irrf.valor),
      { tipo: 'menos', detalhe: r.irrf.valor > 0 ? pct(r.irrf.aliquotaEfetiva, 2) + ' efetivo' : 'isento' },
    ],
    r.pensao > 0 && ['Pensão alimentícia', brl(r.pensao), { tipo: 'menos' }],
    r.outrosDescontos > 0 && ['Outros descontos', brl(r.outrosDescontos), { tipo: 'menos' }],
    ['Salário líquido', brl(r.liquido), { tipo: 'total' }],
  ]);
}

export function mostraSalarioLiquido(r, t) {
  if (r.bruto <= 0) return erro('Informe o salário bruto para ver a conta.');
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(
    `Salário líquido em ${t.ano}`,
    brl(r.liquido),
    `de ${brl(r.bruto)} brutos · INSS e IR levam ${pct(r.aliquotaEfetiva, 2)}`
  );
  h += barra([
    { rotulo: 'Líquido', valor: r.liquido, classe: 'liq' },
    { rotulo: 'INSS', valor: r.inss.valor, classe: 'inss' },
    { rotulo: 'IR', valor: r.irrf.valor, classe: 'ir' },
    { rotulo: 'Outros', valor: r.pensao + r.outrosDescontos, classe: 'outros' },
  ]);
  h += reciboSalario(r);
  h += passo('1. INSS', brl(r.inss.valor), blocoInss(r.inss, t));
  h += passo('2. Imposto de Renda na fonte', brl(r.irrf.valor), blocoIrrf(r.irrf, t));
  h += passo(
    '3. Fora do holerite: FGTS',
    brl(r.fgts),
    nota(
      `A empresa deposita ${pct(t.fgts.aliquota)} do bruto na sua conta do FGTS: <strong>${brl(r.fgts)}</strong> por mês. Esse valor não é descontado do salário.`
    ),
    false
  );
  return h;
}

export function mostraSalarioBruto(r, t) {
  if (r.alvo <= 0) return erro('Informe o salário líquido que você quer receber.');
  const d = r.detalhe;
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(`Salário bruto necessário em ${t.ano}`, brl(r.bruto), `para receber ${brl(d.liquido)} líquidos por mês`);
  h += reciboSalario(d);
  if (!r.exato)
    h += nota(
      `Por causa do arredondamento em centavos, o bruto mais próximo dá ${brl(d.liquido)} líquidos (diferença de ${brl(Math.abs(r.diferenca))}).`
    );
  h += nota(
    'A conta é feita ao contrário: o site testa valores de bruto até achar o menor que, depois de INSS e IR, chega ao líquido pedido.'
  );
  h += passo('1. INSS sobre o bruto encontrado', brl(d.inss.valor), blocoInss(d.inss, t));
  h += passo('2. Imposto de Renda na fonte', brl(d.irrf.valor), blocoIrrf(d.irrf, t));
  return h;
}

export function mostraDecimo(r, t) {
  if (r.base <= 0) return erro('Informe o salário bruto.');
  if (r.meses <= 0) return erro('Informe quantos meses você trabalhou no ano (de 1 a 12).');
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(
    `13º salário líquido em ${t.ano}`,
    brl(r.liquido),
    `${r.meses}/12 de ${brl(r.base)} = ${brl(r.bruto)} brutos`
  );
  h += recibo('As duas parcelas', [
    ['13º bruto', brl(r.bruto), { tipo: 'mais', detalhe: `${r.meses}/12 avos` }],
    ['1ª parcela (até 30 de novembro)', brl(r.primeira), { tipo: 'info', detalhe: 'metade, sem descontos' }],
    ['INSS', brl(r.inss.valor), { tipo: 'menos' }],
    [
      'Imposto de Renda',
      brl(r.irrf.valor),
      { tipo: 'menos', detalhe: r.irrf.valor > 0 ? 'só na 2ª parcela' : 'isento' },
    ],
    r.pensao > 0 && ['Pensão alimentícia', brl(r.pensao), { tipo: 'menos' }],
    ['2ª parcela (até 20 de dezembro)', brl(r.segunda), { tipo: 'info', detalhe: 'bruto − 1ª parcela − descontos' }],
    ['Total líquido das duas parcelas', brl(r.liquido), { tipo: 'total' }],
  ]);
  if (r.media > 0) h += nota(`A base inclui ${brl(r.media)} de média de horas extras, comissões ou adicionais.`);
  h += passo(
    '1. INSS do 13º',
    brl(r.inss.valor),
    blocoInss(r.inss, t, '13º') +
      nota('O INSS do 13º é calculado separado do salário de dezembro, sobre o valor cheio do 13º.')
  );
  h += passo(
    '2. Imposto de Renda do 13º',
    brl(r.irrf.valor),
    blocoIrrf(r.irrf, t, { oQue: '13º' }) +
      nota(
        'O IR do 13º é "exclusivo na fonte": é calculado sozinho, sem somar com o salário, e não entra no ajuste da declaração anual.'
      )
  );
  return h;
}

export function mostraFerias(r, t) {
  if (r.base <= 0) return erro('Informe o salário bruto.');
  let h = avisoProvisorio(t, ['inss', 'irrf']);
  h += topo(
    `Valor líquido das férias em ${t.ano}`,
    brl(r.liquido),
    `${r.dias} dias de descanso${r.abonoDias ? ` + ${r.abonoDias} dias vendidos` : ''}${r.adiantamento13 ? ' + adiantamento do 13º' : ''}`
  );
  h += recibo('Recibo de férias', [
    [`Férias (${r.dias} dias)`, brl(r.valorFerias), { tipo: 'mais', detalhe: `${brl(r.base)} ÷ 30 × ${r.dias}` }],
    ['1/3 constitucional', brl(r.terco), { tipo: 'mais' }],
    r.abonoDias > 0 && [
      `Abono pecuniário (${r.abonoDias} dias vendidos)`,
      brl(r.abono),
      { tipo: 'mais', detalhe: 'isento de INSS e IR' },
    ],
    r.abonoDias > 0 && ['1/3 sobre o abono', brl(r.tercoAbono), { tipo: 'mais', detalhe: 'isento' }],
    r.adiantamento13 > 0 && [
      'Adiantamento da 1ª parcela do 13º',
      brl(r.adiantamento13),
      { tipo: 'mais', detalhe: 'metade do salário, sem desconto' },
    ],
    ['INSS', brl(r.inss.valor), { tipo: 'menos', detalhe: `sobre ${brl(r.tributavel)}` }],
    ['Imposto de Renda', brl(r.irrf.valor), { tipo: 'menos', detalhe: r.irrf.valor > 0 ? '' : 'isento' }],
    r.pensao > 0 && ['Pensão alimentícia', brl(r.pensao), { tipo: 'menos' }],
    ['Líquido a receber', brl(r.liquido), { tipo: 'total' }],
  ]);
  h += nota(
    'O pagamento deve cair até 2 dias antes do início das férias. No mês da volta, o salário vem menor, porque os dias de férias já foram pagos adiantados.'
  );
  h += passo('1. INSS das férias', brl(r.inss.valor), blocoInss(r.inss, t, 'valor'));
  h += passo(
    '2. Imposto de Renda das férias',
    brl(r.irrf.valor),
    blocoIrrf(r.irrf, t, { oQue: 'férias + 1/3' }) +
      nota(
        'O IR das férias é calculado separado do salário do mês. Aplicamos aqui a redução da Lei 15.270/2025 sobre o valor das férias, que é a leitura adotada pelos sistemas de folha; a Receita não publicou orientação específica para férias.'
      )
  );
  return h;
}

export function mostraReajuste(r) {
  if (r.atual <= 0) return erro('Informe o salário atual.');
  let h = topo(
    r.modo === 'percentual' ? 'Percentual de aumento' : 'Novo salário',
    r.modo === 'percentual' ? pct(r.percentual, 2) : brl(r.novo),
    `de ${brl(r.atual)} para ${brl(r.novo)} (${r.diferenca >= 0 ? '+' : '−'}${brl(Math.abs(r.diferenca))})`
  );
  h += recibo('Conta', [
    ['Salário atual', brl(r.atual), { tipo: 'info' }],
    [
      'Reajuste',
      pct(r.percentual, 2),
      { tipo: 'info', detalhe: r.modo === 'percentual' ? `${brl(r.novo)} ÷ ${brl(r.atual)} − 1` : '' },
    ],
    ['Diferença por mês', brl(r.diferenca), { tipo: 'info' }],
    ['Novo salário', brl(r.novo), { tipo: 'total' }],
    ['Diferença em 13 salários (12 meses + 13º)', brl(r.diferenca * 13), { tipo: 'info' }],
  ]);
  if (r.liquidoAtual !== undefined) {
    h += recibo('No bolso (líquido de INSS e IR)', [
      ['Líquido atual', brl(r.liquidoAtual), { tipo: 'info' }],
      ['Líquido novo', brl(r.liquidoNovo), { tipo: 'info' }],
      [
        'Aumento líquido por mês',
        brl(r.liquidoNovo - r.liquidoAtual),
        { tipo: 'total', detalhe: r.liquidoAtual > 0 ? pct(r.liquidoNovo / r.liquidoAtual - 1, 2) : '' },
      ],
    ]);
    h += nota(
      'O aumento líquido costuma ser menor que o bruto em percentual, porque a parte nova do salário cai nas faixas mais altas de INSS e IR.'
    );
  }
  return h;
}
