// Páginas "fixas": início, índice e páginas das calculadoras, guias, institucionais e tabelas.
import { brl, brlCurto, pct, num } from '../calc/util.js';
import { inssEmpregado } from '../calc/inss.js';
import { dasMei } from '../calc/mei.js';
import { esc, tabela, recibo } from '../ui/render.js';
import { CALCULADORAS, CATEGORIAS, resultadoHtml } from '../ui/calculadoras.js';
import { formulario } from './form.js';
import { avalia, extraiFaq, contaPalavras } from './conteudo.js';
import { AVISO_ESTIMATIVA, cartoesCalculadoras, faqLd, fontesHtml } from './layout.js';

const dataBr = iso => iso.split('-').reverse().join('/');
const lista = s =>
  (s || '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);

function organizacao(site) {
  return { '@type': 'Organization', name: site.cfg.nome, url: site.abs('/'), logo: site.abs('/icon-512.png') };
}

// ---------- início ----------

export function paginaInicio(site, guias) {
  const { ctx } = site;
  const t = ctx.t;
  const novo = ctx.tabelas[ctx.ano + 1] || t;
  const velho = ctx.tabelas[novo.ano - 1];
  const destaques = Object.keys(CALCULADORAS).filter(s => CALCULADORAS[s].destaque);
  const novidades = [];
  if (velho) {
    novidades.push(
      `<li><b>${brl(novo.salarioMinimo.mensal)}</b><span>Salário mínimo de ${novo.ano} (era ${brl(velho.salarioMinimo.mensal)} em ${velho.ano}: +${pct(novo.salarioMinimo.mensal / velho.salarioMinimo.mensal - 1, 2)}). <a href="${site.url('/guias/salario-minimo-2027/')}">O que muda</a></span></li>`
    );
  }
  novidades.push(
    `<li><b>${brlCurto(t.irrf.reducao.limiteIsencao)}</b><span>Quem ganha até esse valor por mês não paga IR na fonte desde janeiro de 2026; até ${brlCurto(t.irrf.reducao.limiteParcial)} o imposto é reduzido. <a href="${site.url('/guias/imposto-de-renda-na-fonte/')}">Como funciona</a></span></li>`
  );
  novidades.push(
    `<li><b>${ctx.jornada.jornadaSemanal} horas</b><span>Jornada semanal máxima em vigor, com dois dias de descanso. O divisor da hora passou para ${ctx.jornada.divisorMensal}. <a href="${site.url('/hora-extra/')}">Calcular hora extra</a></span></li>`
  );
  if (novo.mei.limiteAnual !== (velho || novo).mei.limiteAnual) {
    novidades.push(
      `<li><b>${brlCurto(novo.mei.limiteAnual)}</b><span>Novo limite de faturamento do MEI em ${novo.ano} (era ${brlCurto(velho.mei.limiteAnual)}). <a href="${site.url('/mei/')}">Ver DAS e limite</a></span></li>`
    );
  }
  const grupos = Object.entries(CATEGORIAS)
    .map(([cat, nome]) => {
      const itens = Object.entries(CALCULADORAS)
        .filter(([, d]) => d.categoria === cat)
        .map(
          ([slug, d]) =>
            `<li data-busca="${esc(d.nome + ' ' + d.curto + ' ' + nome)}"><a class="cartao" href="${site.url('/' + slug + '/')}"><strong>${esc(d.nome)}</strong><span>${esc(d.curto)}</span></a></li>`
        )
        .join('');
      return `<div data-grupo><h3>${esc(nome)}</h3><ul class="grade">${itens}</ul></div>`;
    })
    .join('');
  const corpo = `<section class="capa">
<div>
<span class="selo-ano">Tabelas de ${ctx.ano} · salário mínimo ${brl(t.salarioMinimo.mensal)}</span>
<h1>Do seu salário, <em>quanto fica</em> no fim?</h1>
<p class="lide">Calculadoras trabalhistas que mostram a conta inteira: cada faixa do INSS, cada passo do Imposto de Renda, com a tabela do ano e a fonte oficial.</p>
<ul class="promessas"><li>Conta passo a passo</li><li>Tabelas de ${ctx.anos.join(' e ')}</li><li>Sem cadastro</li><li>Nada sai do seu aparelho</li></ul>
</div>
<form class="ficha" action="${site.url('/salario-liquido/')}" method="get">
<h2>Salário líquido em 10 segundos</h2>
<div class="campo"><label for="inicio-bruto">Salário bruto mensal</label><div class="entrada"><span aria-hidden="true">R$</span><input type="text" inputmode="decimal" id="inicio-bruto" name="bruto" placeholder="5.000,00" autocomplete="off" required></div></div>
<button class="botao largo" type="submit">Ver quanto fica</button>
<p class="nota">Abre a calculadora completa com INSS, IR, FGTS e a conta faixa por faixa.</p>
</form>
</section>
<section class="secao" aria-labelledby="h-mais"><h2 id="h-mais">Mais usadas</h2>${cartoesCalculadoras(site, destaques, 'grande')}</section>
<section class="secao" aria-labelledby="h-nov"><h2 id="h-nov">O que mudou para ${novo.ano}</h2><ul class="novidades">${novidades.join('')}</ul></section>
<section class="secao" id="calculadoras" aria-labelledby="h-todas"><h2 id="h-todas">Todas as calculadoras</h2>
<div class="busca"><label for="busca" class="so-leitor">Buscar calculadora</label><input type="search" id="busca" data-filtro placeholder="Buscar: rescisão, férias, MEI, juros…" autocomplete="off"></div>
${grupos}<p id="busca-vazia" hidden>Nenhuma calculadora com esse nome. Veja a <a href="${site.url('/calculadoras/')}">lista completa</a>.</p></section>
<section class="secao" aria-labelledby="h-guias"><h2 id="h-guias">Guias para entender a conta</h2><ul class="grade">${guias
    .slice(0, 6)
    .map(
      g =>
        `<li><a class="cartao" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.titulo)}</strong><span>${esc(g.meta.resumo || g.meta.descricao)}</span></a></li>`
    )
    .join('')}</ul><p class="mt"><a href="${site.url('/guias/')}">Ver todos os ${guias.length} guias</a></p></section>
<section class="secao prosa" aria-labelledby="h-conf"><h2 id="h-conf">Por que dá para confiar na conta</h2>
<p>A maioria das calculadoras entrega só o número final. Aqui cada resultado vem com a conta aberta: quanto do seu salário caiu em cada faixa do INSS, qual caminho deu menos Imposto de Renda (deduções legais ou desconto simplificado) e como a redução para quem ganha até ${brlCurto(t.irrf.reducao.limiteParcial)} foi aplicada. Assim você confere com o holerite linha por linha.</p>
<p>Os valores de lei não ficam espalhados no código: estão em uma tabela por ano, com a norma que fixou cada número. Quando uma tabela ainda não foi publicada, a página avisa que é provisória. Veja as <a href="${site.url('/tabelas/')}">tabelas e fontes</a>.</p>
<p>O site não pede cadastro, e o que você digita fica só no seu navegador.</p></section>
${site.apoie()}`;
  return {
    caminho: '/',
    html: site.pagina({
      caminho: '/',
      titulo: `${site.cfg.nome}: calculadoras de salário líquido, rescisão, férias e 13º (${ctx.ano})`,
      semMarca: true,
      descricao: `Calcule salário líquido, rescisão, férias, 13º, hora extra, FGTS e seguro-desemprego com a tabela de ${ctx.ano}. Conta explicada faixa por faixa, sem cadastro.`,
      corpo,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: site.cfg.nome,
          url: site.abs('/'),
          inLanguage: 'pt-BR',
          description: 'Calculadoras trabalhistas e financeiras com a conta explicada passo a passo.',
        },
        { '@context': 'https://schema.org', ...organizacao(site) },
      ],
    }),
  };
}

export function paginaIndiceCalculadoras(site) {
  const grupos = Object.entries(CATEGORIAS)
    .map(
      ([cat, nome]) =>
        `<h2>${esc(nome)}</h2>${cartoesCalculadoras(
          site,
          Object.keys(CALCULADORAS).filter(s => CALCULADORAS[s].categoria === cat)
        )}`
    )
    .join('');
  const total = Object.keys(CALCULADORAS).length;
  return {
    caminho: '/calculadoras/',
    html: site.pagina({
      caminho: '/calculadoras/',
      titulo: `Todas as calculadoras trabalhistas e financeiras de ${site.ctx.ano}`,
      descricao: `Lista das ${total} calculadoras do ${site.cfg.nome}: salário líquido, rescisão, férias, 13º, hora extra, FGTS, seguro-desemprego, INSS, IRRF, CLT x PJ, MEI e finanças.`,
      migalhas: [['/calculadoras/', 'Calculadoras']],
      corpo: `<div class="abre"><h1>Todas as calculadoras</h1><p class="lide">${total} calculadoras com a conta explicada e a tabela de ${site.ctx.ano}. Escolha a sua:</p></div>${grupos}`,
    }),
  };
}

// ---------- páginas das calculadoras ----------

export function paginaCalculadora(site, slug, conteudo, extras, guias) {
  const { ctx } = site;
  const def = CALCULADORAS[slug];
  const t = ctx.t;
  const ctxPadrao = { t, hoje: ctx.hoje, base: site.base, tabelas: ctx.tabelas };
  const form = formulario(slug, def, { ...ctxPadrao, ano: ctx.ano }, ctx.tabelas);
  const resultado = resultadoHtml(slug, form.cru, t, ctxPadrao);
  const origem = `conteudo/calculadoras/${slug}.html`;
  const cx = site.contexto();
  const meta = {};
  for (const k of Object.keys(conteudo.meta)) meta[k] = avalia(conteudo.meta[k], cx, origem);
  const corpoTexto = avalia(conteudo.corpo, cx, origem);
  const faq = extraiFaq(corpoTexto);
  const relacionadas = lista(meta.relacionadas);
  const guiasRel = lista(meta.guias)
    .map(g => guias.find(x => x.slug === g))
    .filter(Boolean);
  const provisoria = (def.secoes || []).some(s => t[s] && t[s].provisorio);
  const selo = def.secoes
    ? `<span class="selo-ano">Tabela de ${ctx.ano}${provisoria ? ' · parte provisória' : ''}</span>`
    : '';
  const corpo = `<div class="abre">${selo}<h1>${meta.h1}</h1><p class="lide">${meta.resumo}</p></div>
<div class="calc">
${form.html}
<section id="resultado" class="resultado" aria-label="Resultado do cálculo">${resultado}</section>
</div>
<p id="status" class="so-leitor" aria-live="polite"></p>
<p class="estimativa">${AVISO_ESTIMATIVA}</p>
${site.anuncio('resultado')}
<article class="prosa secao">${corpoTexto}</article>
${extras || ''}
${site.afiliados(slug)}
${relacionadas.length ? `<section class="secao"><h2>Calculadoras relacionadas</h2>${cartoesCalculadoras(site, relacionadas)}</section>` : ''}
${guiasRel.length ? `<section class="secao"><h2>Para entender melhor</h2><ul class="grade">${guiasRel.map(g => `<li><a class="cartao" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.titulo)}</strong><span>${esc(g.meta.resumo || '')}</span></a></li>`).join('')}</ul></section>` : ''}
${def.secoes ? fontesHtml(t, [...new Set(['salarioMinimo', ...def.secoes, ...(meta.fontes ? lista(meta.fontes) : [])])]) : ''}
${site.apoie()}`;
  const caminho = `/${slug}/`;
  return {
    caminho,
    palavras: contaPalavras(corpoTexto),
    html: site.pagina({
      caminho,
      titulo: meta.titulo,
      descricao: meta.descricao,
      migalhas: [
        ['/calculadoras/', 'Calculadoras'],
        [caminho, def.nome],
      ],
      corpo,
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: meta.h1,
          url: site.abs(caminho),
          description: meta.descricao,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Qualquer (navegador)',
          inLanguage: 'pt-BR',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
          publisher: organizacao(site),
        },
        faqLd(faq),
      ].filter(Boolean),
    }),
  };
}

// ---------- guias ----------

export function paginasGuias(site, guias) {
  const { ctx } = site;
  const paginas = [];
  const prontos = guias.map(g => {
    const origem = `conteudo/guias/${g.slug}.html`;
    const cx = site.contexto();
    const meta = {};
    for (const k of Object.keys(g.meta)) meta[k] = avalia(g.meta[k], cx, origem);
    const corpo = avalia(g.corpo, cx, origem);
    return { ...g, meta, corpoHtml: corpo, palavras: contaPalavras(corpo) };
  });
  for (const g of prontos) {
    const caminho = `/guias/${g.slug}/`;
    const faq = extraiFaq(g.corpoHtml);
    const rel = lista(g.meta.relacionadas);
    const outros = prontos.filter(x => x.slug !== g.slug && lista(g.meta.guias).includes(x.slug));
    // anúncio no meio do texto: antes do terceiro <h2>, se houver
    let texto = g.corpoHtml;
    const ad = site.anuncio('guia');
    if (ad) {
      let n = 0;
      texto = texto.replace(/<h2/g, m => (++n === 3 ? ad + m : m));
    }
    const corpo = `<article class="prosa">
<div class="abre"><span class="selo-ano">Guia · atualizado em ${dataBr(g.meta.atualizado || ctx.hoje)}</span><h1>${g.meta.h1 || g.meta.titulo}</h1><p class="lide">${g.meta.resumo || ''}</p></div>
${texto}
<p class="assinatura">Por <strong>Equipe ${esc(site.cfg.nome)}</strong>. Os exemplos numéricos deste guia são calculados pelos mesmos módulos das calculadoras do site, com a tabela de ${ctx.ano}. Conteúdo informativo: não substitui orientação de contador ou advogado.</p>
</article>
${site.afiliados('guia-' + g.slug)}
${rel.length ? `<section class="secao"><h2>Faça a sua conta</h2>${cartoesCalculadoras(site, rel)}</section>` : ''}
${outros.length ? `<section class="secao"><h2>Continue lendo</h2><ul class="grade">${outros.map(x => `<li><a class="cartao" href="${site.url('/guias/' + x.slug + '/')}"><strong>${esc(x.meta.h1 || x.meta.titulo)}</strong><span>${esc(x.meta.resumo || '')}</span></a></li>`).join('')}</ul></section>` : ''}
${site.apoie()}`;
    paginas.push({
      caminho,
      palavras: g.palavras,
      html: site.pagina({
        caminho,
        titulo: g.meta.titulo,
        descricao: g.meta.descricao,
        tipoOg: 'article',
        migalhas: [
          ['/guias/', 'Guias'],
          [caminho, g.meta.h1 || g.meta.titulo],
        ],
        corpo,
        jsonld: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: g.meta.h1 || g.meta.titulo,
            description: g.meta.descricao,
            inLanguage: 'pt-BR',
            datePublished: g.meta.publicado || ctx.hoje,
            dateModified: g.meta.atualizado || ctx.hoje,
            mainEntityOfPage: site.abs(caminho),
            image: site.abs('/og.png'),
            author: { '@type': 'Organization', name: 'Equipe ' + site.cfg.nome, url: site.abs('/sobre/') },
            publisher: organizacao(site),
          },
          faqLd(faq),
        ].filter(Boolean),
      }),
    });
  }
  const ordenados = [...prontos].sort((a, b) => Number(a.meta.ordem || 99) - Number(b.meta.ordem || 99));
  paginas.push({
    caminho: '/guias/',
    html: site.pagina({
      caminho: '/guias/',
      titulo: `Guias trabalhistas de ${ctx.ano}: INSS, IR, rescisão, férias, 13º e mais`,
      descricao: `${prontos.length} guias diretos, com exemplos de conta: como é calculado o INSS, o IR na fonte e a isenção até R$ 5 mil, direitos na demissão, férias, 13º, FGTS, MEI e CLT x PJ.`,
      migalhas: [['/guias/', 'Guias']],
      corpo: `<div class="abre"><h1>Guias</h1><p class="lide">Textos diretos para entender a conta antes de fazer. Todo exemplo usa a tabela de ${ctx.ano} e é calculado pelas mesmas fórmulas das calculadoras.</p></div><ul class="grade">${ordenados
        .map(
          g =>
            `<li><a class="cartao grande" href="${site.url('/guias/' + g.slug + '/')}"><strong>${esc(g.meta.h1 || g.meta.titulo)}</strong><span>${esc(g.meta.resumo || g.meta.descricao)}</span></a></li>`
        )
        .join('')}</ul>`,
    }),
  });
  return { paginas, prontos: ordenados };
}

// ---------- institucionais ----------

export function paginasInstitucionais(site, arquivos) {
  return arquivos.map(a => {
    const origem = `conteudo/paginas/${a.slug}.html`;
    const cx = site.contexto();
    const meta = {};
    for (const k of Object.keys(a.meta)) meta[k] = avalia(a.meta[k], cx, origem);
    const corpo = avalia(a.corpo, cx, origem);
    const caminho = `/${a.slug}/`;
    return {
      caminho,
      html: site.pagina({
        caminho,
        titulo: meta.titulo,
        descricao: meta.descricao,
        migalhas: [[caminho, meta.h1 || meta.titulo]],
        corpo: `<article class="prosa"><div class="abre"><h1>${meta.h1 || meta.titulo}</h1></div>${corpo}</article>`,
      }),
    };
  });
}

// ---------- tabelas do ano ----------

function fonte(f) {
  return f ? `<p class="fonte">Fonte: <a href="${esc(f.url)}" rel="noopener noreferrer">${esc(f.nome)}</a></p>` : '';
}

function blocoTabelas(t) {
  let h = `<section class="secao" id="ano-${t.ano}"><h2>Tabelas de ${t.ano}${t.provisorio ? ' (parte provisória)' : ''}</h2>`;
  if (t.provisorio) h += `<div class="aviso" role="note"><strong>Atenção:</strong> ${esc(t.notaProvisorio)}</div>`;
  const sm = t.salarioMinimo;
  h += `<h3>Salário mínimo</h3>${tabela(['', 'Valor'], [['Mensal', brl(sm.mensal)], ['Por dia', brl(sm.diario)], [`Por hora${sm.horaAposTransicao ? ' (divisor ' + t.trabalho.divisorMensal + ')' : ''}`, brl(sm.hora)], ...(sm.horaAposTransicao ? [[`Por hora a partir de ${dataBr(t.trabalho.transicao.aPartirDe)} (divisor ${t.trabalho.transicao.divisorMensal})`, brl(sm.horaAposTransicao)]] : [])], { rotulo: 'Salário mínimo ' + t.ano })}${fonte(sm.fonte)}`;
  h += `<h3>INSS do empregado${t.inss.provisorio ? ' — provisória' : ''}</h3>`;
  if (t.inss.provisorio) h += `<p>${esc(t.inss.notaProvisorio)}</p>`;
  h += tabela(
    ['Salário de contribuição', 'Alíquota', 'INSS acumulado no fim da faixa'],
    t.inss.faixas.map((f, i, a) => [
      i === 0 ? `até ${brl(f.ate)}` : `de ${brl(a[i - 1].ate + 0.01)} a ${brl(f.ate)}`,
      pct(f.aliquota),
      brl(inssEmpregado(f.ate, t).valor),
    ]),
    { rotulo: 'INSS ' + t.ano }
  );
  h += `<p>Teto: ${brl(t.inss.teto)}. Desconto máximo: ${brl(inssEmpregado(t.inss.teto, t).valor)}. Contribuinte individual e facultativo: ${pct(t.inss.contribuinteIndividual.aliquotaNormal)} (plano normal), ${pct(t.inss.contribuinteIndividual.aliquotaSimplificada)} sobre o mínimo (simplificado) ou ${pct(t.inss.contribuinteIndividual.aliquotaBaixaRenda)} sobre o mínimo (baixa renda e MEI).</p>${fonte(t.inss.fonte)}`;
  h += `<h3>Imposto de Renda na fonte (mensal)</h3>${tabela(
    ['Base de cálculo', 'Alíquota', 'Parcela a deduzir'],
    t.irrf.faixas.map((f, i, a) => [
      i === 0
        ? `até ${brl(f.ate)}`
        : f.ate === null
          ? `acima de ${brl(a[i - 1].ate)}`
          : `de ${brl(a[i - 1].ate + 0.01)} a ${brl(f.ate)}`,
      f.aliquota ? pct(f.aliquota) : 'isento',
      f.deduzir ? brl(f.deduzir) : '—',
    ]),
    { rotulo: 'IRRF ' + t.ano }
  )}<p>Dedução por dependente: ${brl(t.irrf.deducaoDependente)}. Desconto simplificado mensal: ${brl(t.irrf.descontoSimplificado)}.</p>${fonte(t.irrf.fonte)}`;
  const r = t.irrf.reducao;
  h += `<h3>Redução do IR (Lei 15.270/2025)</h3>${tabela(
    ['Rendimento tributável do mês', 'Redução do imposto'],
    [
      [`até ${brl(r.limiteIsencao)}`, `até ${brl(r.reducaoMaxima)} (imposto zero)`],
      [
        `de ${brl(r.limiteIsencao + 0.01)} a ${brl(r.limiteParcial)}`,
        `${brl(r.constante)} − (${num(r.coeficiente, 6)} × rendimento)`,
      ],
      [`acima de ${brl(r.limiteParcial)}`, 'sem redução'],
    ],
    { rotulo: 'Redução do IR ' + t.ano }
  )}${fonte(t.irrf.fonteReducao)}`;
  const sd = t.seguroDesemprego;
  h += `<h3>Seguro-desemprego${sd.provisorio ? ' — provisória' : ''}</h3>`;
  if (sd.provisorio) h += `<p>${esc(sd.notaProvisorio)}</p>`;
  h += tabela(
    ['Média dos 3 últimos salários', 'Valor da parcela'],
    [
      [`até ${brl(sd.faixas[0].ate)}`, `média × ${num(sd.faixas[0].fator, 1)}`],
      [
        `de ${brl(sd.faixas[0].ate + 0.01)} a ${brl(sd.faixas[1].ate)}`,
        `(média − ${brl(sd.faixas[0].ate)}) × ${num(sd.faixas[1].fator, 1)} + ${brl(sd.faixas[1].soma)}`,
      ],
      [`acima de ${brl(sd.faixas[1].ate)}`, `${brl(sd.maximo)} (teto)`],
    ],
    { rotulo: 'Seguro-desemprego ' + t.ano }
  );
  h += `<p>Parcela mínima: ${brl(sd.minimo)}. Valores com centavos são arredondados para o real inteiro acima.</p>${fonte(sd.fonte)}`;
  h += `<h3>Salário-família${t.salarioFamilia.provisorio ? ' — provisório' : ''}</h3><p>Cota de ${brl(t.salarioFamilia.cota)} por filho de até 14 anos (ou inválido), para quem recebe até ${brl(t.salarioFamilia.limiteRemuneracao)} por mês.</p>${fonte(t.salarioFamilia.fonte)}`;
  h += `<h3>FGTS</h3><p>Depósito de ${pct(t.fgts.aliquota)} do salário (${pct(t.fgts.aliquotaAprendiz)} para aprendiz). Multa de ${pct(t.fgts.multaSemJustaCausa)} na demissão sem justa causa e de ${pct(t.fgts.multaAcordo)} no acordo, com saque de ${pct(t.fgts.saqueAcordo)} do saldo.</p>${tabela(
    ['Saldo', 'Alíquota', 'Parcela adicional'],
    t.fgts.saqueAniversario.map((f, i, a) => [
      i === 0
        ? `até ${brl(f.ate)}`
        : f.ate === null
          ? `acima de ${brl(a[i - 1].ate)}`
          : `de ${brl(a[i - 1].ate + 0.01)} a ${brl(f.ate)}`,
      pct(f.aliquota),
      f.adicional ? brl(f.adicional) : '—',
    ]),
    { legenda: 'Saque-aniversário', rotulo: 'Saque-aniversário' }
  )}${fonte(t.fgts.fonte)}`;
  const m = t.mei;
  const das = (atividade, caminhoneiro) => dasMei({ atividade, caminhoneiro }, t);
  h += `<h3>MEI${m.provisorio ? ' — parte provisória' : ''}</h3>`;
  if (m.provisorio) h += `<p>${esc(m.notaProvisorio)}</p>`;
  h += tabela(
    ['Atividade', 'DAS mensal', ...(m.cbsIbs ? ['Com CBS + IBS'] : []), 'MEI Caminhoneiro'],
    [
      ['comercio', 'Comércio ou indústria'],
      ['servicos', 'Serviços'],
      ['ambos', 'Comércio e serviços'],
    ].map(([k, nome]) => [
      nome,
      brl(das(k).total),
      ...(m.cbsIbs ? [brl(das(k).totalComCbsIbs)] : []),
      brl(das(k, true).total),
    ]),
    { rotulo: 'DAS do MEI ' + t.ano }
  );
  h += `<p>Limite de faturamento: ${brl(m.limiteAnual)} por ano (${brl(m.limiteMensal)} por mês no ano de abertura). MEI Caminhoneiro: ${brl(m.limiteAnualCaminhoneiro)}. Até ${m.maxEmpregados} ${m.maxEmpregados === 1 ? 'empregado' : 'empregados'}.</p>${fonte(m.fonte)}`;
  const s = t.simples;
  h += `<h3>Simples Nacional — Anexos III e V (serviços)</h3>${tabela(
    ['Receita bruta em 12 meses', 'Anexo III', 'Deduzir (III)', 'Anexo V', 'Deduzir (V)'],
    s.anexoIII.map((f, i) => [
      `até ${brlCurto(f.ate)}`,
      pct(f.aliquota),
      f.deduzir ? brlCurto(f.deduzir) : '—',
      pct(s.anexoV[i].aliquota),
      s.anexoV[i].deduzir ? brlCurto(s.anexoV[i].deduzir) : '—',
    ]),
    { rotulo: 'Simples Nacional ' + t.ano }
  )}<p>Fator R: folha de pagamento (com pró-labore) dos últimos 12 meses ÷ receita dos últimos 12 meses. A partir de ${pct(s.fatorR)}, as atividades do Anexo V são tributadas pelo Anexo III.</p>${fonte(s.fonte)}`;
  const tr = t.trabalho;
  h += `<h3>Jornada e adicionais</h3>${tabela(
    ['Regra', 'Valor'],
    [
      [
        'Jornada semanal máxima',
        `${tr.jornadaSemanal} horas` +
          (tr.transicao ? `; ${tr.transicao.jornadaSemanal} horas a partir de ${dataBr(tr.transicao.aPartirDe)}` : ''),
      ],
      [
        'Divisor do salário-hora',
        `${tr.divisorMensal}` +
          (tr.transicao ? `; ${tr.transicao.divisorMensal} a partir de ${dataBr(tr.transicao.aPartirDe)}` : ''),
      ],
      ['Hora extra', `no mínimo ${pct(tr.adicionalHoraExtra)} a mais`],
      ['Adicional noturno (urbano)', `${pct(tr.adicionalNoturno)}, hora de ${num(tr.minutosHoraNoturna, 1)} minutos`],
      [
        'Aviso prévio',
        `${t.avisoPrevio.diasBase} dias + ${t.avisoPrevio.diasPorAno} por ano completo, até ${t.avisoPrevio.maximoDias}`,
      ],
    ],
    { rotulo: 'Jornada ' + t.ano }
  )}${fonte(tr.fonte)}</section>`;
  return h;
}

export function paginaTabelas(site) {
  const { ctx } = site;
  const ordem = [ctx.ano, ...ctx.anos.filter(a => a !== ctx.ano)];
  const corpo = `<article class="prosa larga"><div class="abre"><h1>Tabelas de ${ctx.anos.join(' e ')}: INSS, IR, salário mínimo, seguro-desemprego e MEI</h1><p class="lide">Todos os números que as calculadoras do ${esc(site.cfg.nome)} usam, com a norma que fixou cada um. Conferidos em ${dataBr(ctx.t.conferidoEm)}.</p></div>
<ul class="etiquetas">${ordem.map(a => `<li><a href="#ano-${a}">Tabelas de ${a}</a></li>`).join('')}</ul>
${ordem.map(a => blocoTabelas(ctx.tabelas[a])).join('')}
</article>`;
  return {
    caminho: '/tabelas/',
    html: site.pagina({
      caminho: '/tabelas/',
      titulo: `Tabelas ${ctx.anos.join(' e ')}: INSS, IRRF, salário mínimo, seguro-desemprego, MEI`,
      descricao: `Tabela do INSS, do Imposto de Renda na fonte, salário mínimo, seguro-desemprego, salário-família, FGTS, DAS do MEI e Simples Nacional de ${ctx.anos.join(' e ')}, com a fonte oficial de cada número.`,
      migalhas: [['/tabelas/', 'Tabelas']],
      corpo,
    }),
  };
}

export { recibo };
