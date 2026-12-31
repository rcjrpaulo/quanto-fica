// Página inicial.
import { brl, brlCurto, pct } from '../../calc/util.js';
import { esc } from '../../ui/render.js';
import { CALCULADORAS, CATEGORIAS } from '../../ui/calculadoras.js';
import { cartoesCalculadoras } from '../layout.js';
import { organizacao } from './comum.js';

/** Itens de "O que mudou": só entram as comparações que as tabelas disponíveis permitem. */
function itensNovidades(site, novo, velho) {
  const { ctx } = site;
  const t = ctx.t;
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
  return novidades;
}

/** Todas as calculadoras por categoria, com o texto que a busca da página usa. */
function gruposComBusca(site) {
  return Object.entries(CATEGORIAS)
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
}

export function paginaInicio(site, guias) {
  const { ctx } = site;
  const t = ctx.t;
  const novo = ctx.tabelas[ctx.ano + 1] || t;
  const velho = ctx.tabelas[novo.ano - 1];
  const destaques = Object.keys(CALCULADORAS).filter(s => CALCULADORAS[s].destaque);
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
<section class="secao" aria-labelledby="h-nov"><h2 id="h-nov">O que mudou para ${novo.ano}</h2><ul class="novidades">${itensNovidades(site, novo, velho).join('')}</ul></section>
<section class="secao" id="calculadoras" aria-labelledby="h-todas"><h2 id="h-todas">Todas as calculadoras</h2>
<div class="busca"><label for="busca" class="so-leitor">Buscar calculadora</label><input type="search" id="busca" data-filtro placeholder="Buscar: rescisão, férias, MEI, juros…" autocomplete="off"></div>
${gruposComBusca(site)}<p id="busca-vazia" hidden>Nenhuma calculadora com esse nome. Veja a <a href="${site.url('/calculadoras/')}">lista completa</a>.</p></section>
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
