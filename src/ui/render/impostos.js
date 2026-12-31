// Telas e blocos de INSS e Imposto de Renda, com a conta faixa por faixa.
import { brl, num, pct, plural } from '../../calc/util.js';
import { PLANOS_INSS } from '../../calc/inss.js';
import { avisoProvisorio, erro, esc, faixaTxt, nota, recibo, tabela, topo } from './pecas.js';

export function blocoInss(inss, t, oQue = 'salário') {
  if (inss.base <= 0) return nota('Sem base para INSS.');
  const linhas = inss.faixas.map(f => [faixaTxt(f.de, f.ate), pct(f.aliquota), brl(f.fatia), brl(f.valor)]);
  linhas.push({
    classe: 'total',
    celulas: ['Total', pct(inss.aliquotaEfetiva, 2), brl(inss.baseCalculo), brl(inss.valor)],
  });
  let h = tabela(['Faixa do ' + oQue, 'Alíquota', 'Parte na faixa', 'INSS'], linhas, { rotulo: 'INSS por faixa' });
  if (inss.acimaDoTeto)
    h += nota(
      `O valor passa do teto do INSS de ${t.ano} (${brl(t.inss.teto)}). O que excede o teto não paga contribuição, por isso o desconto máximo é ${brl(inss.valor)}.`
    );
  else
    h += nota(
      'Cada alíquota vale só para a parte do valor que cai na faixa dela. A soma é feita antes de arredondar, por isso o total pode diferir em 1 centavo da soma das linhas.'
    );
  return h;
}

/** Os dois caminhos do IR lado a lado (deduções legais e desconto simplificado), com o escolhido marcado. */
function caminhosDoIr(ir, t, oQue) {
  const d = ir.deducoes;
  const linhasLegal = [
    [`Rendimento tributável (${oQue})`, brl(ir.rendimento), { tipo: 'mais' }],
    ['INSS', brl(d.inss), { tipo: 'menos' }],
  ];
  if (d.dependentes > 0)
    linhasLegal.push([
      `${d.dependentes} ${plural(d.dependentes, 'dependente', 'dependentes')}`,
      brl(d.valorDependentes),
      { tipo: 'menos', detalhe: `${brl(t.irrf.deducaoDependente)} cada` },
    ]);
  if (d.pensao > 0) linhasLegal.push(['Pensão alimentícia', brl(d.pensao), { tipo: 'menos' }]);
  if (d.outras > 0) linhasLegal.push(['Outras deduções', brl(d.outras), { tipo: 'menos' }]);
  linhasLegal.push(
    ['Base com deduções legais', brl(ir.legal.base), { tipo: 'total' }],
    ['Imposto por esse caminho', brl(ir.legal.valor), { tipo: 'info' }]
  );
  const linhasSimp = [
    [`Rendimento tributável (${oQue})`, brl(ir.rendimento), { tipo: 'mais' }],
    ['Desconto simplificado', brl(ir.descontoSimplificado), { tipo: 'menos', detalhe: 'fixo, no lugar das deduções' }],
    ['Base com desconto simplificado', brl(ir.simplificado.base), { tipo: 'total' }],
    ['Imposto por esse caminho', brl(ir.simplificado.valor), { tipo: 'info' }],
  ];
  let h = `<div class="lado-a-lado"><div class="${ir.metodo === 'legal' ? 'escolhido' : ''}">${recibo('Caminho A: deduções legais' + (ir.metodo === 'legal' ? ' ✓' : ''), linhasLegal)}</div><div class="${ir.metodo === 'simplificado' ? 'escolhido' : ''}">${recibo('Caminho B: desconto simplificado' + (ir.metodo === 'simplificado' ? ' ✓' : ''), linhasSimp)}</div></div>`;
  if (ir.legal.valor === ir.simplificado.valor) h += nota('Os dois caminhos dão o mesmo imposto.');
  else
    h += nota(
      `A fonte pagadora usa o caminho que dá <strong>menos imposto</strong>: aqui, ${ir.metodo === 'legal' ? 'as deduções legais' : 'o desconto simplificado'}.`
    );

  return h;
}

/** Redução da Lei 15.270/2025: total até o limite de isenção, parcial até o segundo limite. */
function notaReducaoIr(ir, r) {
  let h = '';
  if (!r || ir.impostoAntesDaReducao <= 0) return h;
  if (ir.reducao.tipo === 'total') {
    h += nota(
      `<strong>Redução da Lei 15.270/2025:</strong> como o rendimento do mês (${brl(ir.rendimento)}) não passa de ${brl(r.limiteIsencao)}, o imposto de ${brl(ir.impostoAntesDaReducao)} é reduzido em ${brl(ir.reducao.valor)} e fica <strong>zerado</strong>.`,
      'destaque'
    );
  } else if (ir.reducao.tipo === 'parcial') {
    h += `<p class="conta"><span>Redução: ${brl(r.constante)} − (${num(r.coeficiente, 6)} × ${brl(ir.rendimento)})</span> <b>= ${brl(ir.reducao.teorica)}</b></p>`;
    h += nota(
      `<strong>Redução parcial da Lei 15.270/2025:</strong> rendimento entre ${brl(r.limiteIsencao)} e ${brl(r.limiteParcial)} tem um abatimento que vai diminuindo até zerar. Imposto final: ${brl(ir.impostoAntesDaReducao)} − ${brl(ir.reducao.valor)} = <strong>${brl(ir.valor)}</strong>.`,
      'destaque'
    );
  } else if (ir.rendimento <= r.limiteParcial) {
    h += nota('Neste cálculo a redução da Lei 15.270/2025 não foi aplicada.');
  } else {
    h += nota(
      `Rendimento acima de ${brl(r.limiteParcial)} não tem a redução da Lei 15.270/2025: vale o imposto cheio da tabela.`
    );
  }
  return h;
}

export function blocoIrrf(ir, t, o = {}) {
  if (ir.rendimento <= 0) return nota('Sem base para Imposto de Renda.');
  let h = caminhosDoIr(ir, t, o.oQue || 'salário');
  if (ir.impostoAntesDaReducao > 0 || ir.base > t.irrf.faixas[0].ate) {
    h += `<p class="conta"><span>${brl(ir.base)} × ${pct(ir.aliquota)} − ${brl(ir.deduzir)}</span> <b>= ${brl(ir.impostoAntesDaReducao)}</b></p>`;
    h += nota(
      `A base de ${brl(ir.base)} cai na ${ir.faixa}ª faixa da tabela mensal: alíquota de ${pct(ir.aliquota)} e parcela a deduzir de ${brl(ir.deduzir)}.`
    );
  } else {
    h += nota(
      `A base de ${brl(ir.base)} fica dentro da faixa isenta da tabela mensal (até ${brl(t.irrf.faixas[0].ate)}): imposto zero já pela tabela.`
    );
  }
  return h + notaReducaoIr(ir, t.irrf.reducao);
}

export function mostraInss(r, t) {
  let h = avisoProvisorio(t, ['inss']);
  if (r.plano === 'empregado') {
    const i = r.resultado;
    if (i.base <= 0) return erro('Informe o salário bruto.');
    h += topo(
      `Desconto do INSS em ${t.ano}`,
      brl(i.valor),
      `${pct(i.aliquotaEfetiva, 2)} de ${brl(i.base)} (alíquota efetiva)`
    );
    h += blocoInss(i, t);
    return h;
  }
  const c = r.resultado;
  h += topo(
    `Contribuição ao INSS em ${t.ano}`,
    brl(c.valor),
    `${pct(c.aliquota)} sobre ${brl(c.baseCalculo)}${c.codigo ? ` · código de pagamento ${c.codigo}` : ''}`
  );
  h += recibo(esc(PLANOS_INSS[c.plano]), [
    ['Valor informado', brl(c.base), { tipo: 'info' }],
    [
      'Base de cálculo',
      brl(c.baseCalculo),
      {
        tipo: 'info',
        detalhe:
          c.observacao === 'sobre-o-minimo'
            ? 'sempre o salário mínimo neste plano'
            : c.observacao === 'abaixo-do-minimo'
              ? 'não pode ser menor que o salário mínimo'
              : c.observacao === 'acima-do-teto'
                ? 'limitada ao teto do INSS'
                : '',
      },
    ],
    ['Alíquota', pct(c.aliquota), { tipo: 'info' }],
    ['Contribuição do mês', brl(c.valor), { tipo: 'total' }],
  ]);
  const ci = t.inss.contribuinteIndividual;
  h += tabela(
    ['Plano', 'Alíquota', 'Sobre', 'Valor em ' + t.ano],
    [
      [
        'Normal (individual ou facultativo)',
        pct(ci.aliquotaNormal),
        `de ${brl(t.salarioMinimo.mensal)} a ${brl(t.inss.teto)}`,
        `${brl(t.salarioMinimo.mensal * ci.aliquotaNormal)} a ${brl(t.inss.teto * ci.aliquotaNormal)}`,
      ],
      [
        'Simplificado',
        pct(ci.aliquotaSimplificada),
        'salário mínimo',
        brl(t.salarioMinimo.mensal * ci.aliquotaSimplificada),
      ],
      [
        'Facultativo de baixa renda e MEI',
        pct(ci.aliquotaBaixaRenda),
        'salário mínimo',
        brl(t.salarioMinimo.mensal * ci.aliquotaBaixaRenda),
      ],
    ],
    { legenda: 'Planos para quem paga por conta própria', rotulo: 'Planos de contribuição' }
  );
  h += nota(
    'Os planos simplificado e de baixa renda dão direito a aposentadoria por idade no valor de um salário mínimo, mas não contam para aposentadoria por tempo de contribuição, a menos que você complemente a diferença depois.'
  );
  return h;
}

export function mostraIrrf(r, t) {
  if (r.rendimento <= 0) return erro('Informe o rendimento bruto do mês.');
  let h = avisoProvisorio(t, ['irrf']);
  h += topo(
    `Imposto de Renda na fonte em ${t.ano}`,
    brl(r.valor),
    r.valor > 0
      ? `${pct(r.aliquotaEfetiva, 2)} de ${brl(r.rendimento)} (alíquota efetiva)`
      : `isento com rendimento de ${brl(r.rendimento)}`
  );
  h += blocoIrrf(r, t, { oQue: 'rendimento' });
  h += tabela(
    ['Base de cálculo mensal', 'Alíquota', 'Parcela a deduzir'],
    t.irrf.faixas.map((f, i, a) => ({
      classe: i + 1 === r.faixa ? 'total' : '',
      celulas: [
        faixaTxt(i === 0 ? 0 : a[i - 1].ate, f.ate),
        f.aliquota ? pct(f.aliquota) : 'isento',
        f.deduzir ? brl(f.deduzir) : '—',
      ],
    })),
    { legenda: `Tabela progressiva mensal de ${t.ano}`, rotulo: 'Tabela progressiva mensal' }
  );
  return h;
}
